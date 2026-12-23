import { zip } from "fflate";

import { guessGame, guessName } from "../shared/libraryNames";
import type { LocalFileSet, LocalModelFile } from "./localFiles";
import { extOf, filesFromList, folderOf, isJunk, isZip } from "./localFiles";
import { readModelInfo } from "./modelInfo";
import { splitRoots } from "./splitArchive";
import { filesFromZip } from "./zipFiles";

/* Bulk import into the private library (SPEC §13): many downloads → a list of models to confirm. */

/** One zip as it will be stored. */
export interface ImportArchive {
    /** First 16 hex digits of the content's SHA-256: importing the same download twice is noticed. */
    id: string;
    data: Blob;
}

export interface ImportCandidate {
    archive: ImportArchive;
    /** Position of the model inside its archive (part of the library id). */
    index: number;
    /** Path of the model file inside the archive. */
    file: string;
    /** Name of the file the owner picked. */
    source: string;
    character: string;
    outfit: string;
    /** false = looks like a weapon or prop (no head bone); not ticked by default. */
    isCharacter: boolean;
}

export interface ImportScan {
    candidates: ImportCandidate[];
    problems: { name: string; reason: string }[];
    /** Most likely game, null = unknown. */
    game: "HI3" | "Ananta" | null;
}

/** Zips inside zips are followed this deep. */
const MAX_NESTING = 2;
/** Already compressed: storing them as they are is faster and just as small. */
const PACKED = new Set(["png", "jpg", "jpeg", "webp", "gif", "bpmx", "zip"]);
/** Fixed date in rebuilt zips, so the same files always give the same archive id. */
const ZIP_DATE = new Date(2020, 0, 1);

async function archiveOf(data: Blob): Promise<ImportArchive> {
    const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", await data.arrayBuffer()));
    return { id: [...hash.subarray(0, 8)].map(b => b.toString(16).padStart(2, "0")).join(""), data };
}

/** Packs the files of one model folder; paths start at that folder's own name. */
async function repack(set: LocalFileSet, root: string): Promise<{ data: Blob; strip: number }> {
    const strip = root === "" ? 0 : folderOf(root.slice(0, -1)).length;
    const entries: Record<string, [Uint8Array, { level: 0 | 6; mtime: Date }]> = {};
    for (const f of set.files) {
        const path = f.webkitRelativePath;
        if (!path.startsWith(root)) continue;
        entries[path.slice(strip)] = [new Uint8Array(await f.arrayBuffer()), { level: PACKED.has(extOf(path)) ? 0 : 6, mtime: ZIP_DATE }];
    }
    const bytes = await new Promise<Uint8Array>((resolve, reject) => zip(entries, (err, out) => (err ? reject(new Error(err.message)) : resolve(out))));
    return { data: new Blob([bytes as BlobPart], { type: "application/zip" }), strip };
}

async function inspect(model: LocalModelFile): Promise<{ path: string; textures: string[]; isCharacter: boolean }> {
    if (model.kind !== "pmx" && model.kind !== "pmd") return { path: model.path, textures: [], isCharacter: true };
    const info = await readModelInfo(model.kind, new Uint8Array(await model.file.arrayBuffer()));
    return { path: model.path, textures: info?.textures ?? [], isCharacter: info ? info.bones.includes("頭") : true };
}

/**
 * Looks through everything the owner picked (zips, a folder, packs with many characters) and lists
 * the models found, with guessed names. Nothing is uploaded here.
 */
export async function scanForLibrary(files: readonly File[], onProgress?: (done: number, total: number, name: string) => void): Promise<ImportScan> {
    const candidates: ImportCandidate[] = [];
    const problems: ImportScan["problems"] = [];
    const games = { HI3: 0, Ananta: 0 };

    /** Adds a file set's models; `original` = the zip it came from, stored unchanged when not split. */
    const add = async (set: LocalFileSet, source: string, original: Blob | null): Promise<void> => {
        const usable = set.models.filter(m => m.kind !== "vrm");
        if (usable.length === 0) {
            problems.push({ name: source, reason: set.models.length > 0 ? "VRM avatars can't be stored in the library yet. Use “Open model” for them." : "No model (.pmx, .pmd or .bpmx) inside." });
            return;
        }
        const infos = await Promise.all(usable.map(inspect));
        const roots = splitRoots(set.files.map(f => f.webkitRelativePath), infos, original === null);
        for (const root of roots) {
            const { data, strip } = original && root === "" ? { data: original, strip: 0 } : await repack(set, root);
            const archive = await archiveOf(data);
            if (candidates.some(c => c.archive.id === archive.id)) continue; // the same download picked twice
            infos.filter(m => m.path.startsWith(root)).forEach((m, index) => {
                const game = guessGame(source, m.path);
                if (game) games[game]++;
                candidates.push({ archive, index, file: m.path.slice(strip), source, ...guessName(source, m.path), isCharacter: m.isCharacter });
            });
        }
    };

    const addZip = async (file: File, source: string, depth: number): Promise<void> => {
        let set: LocalFileSet;
        try {
            set = await filesFromZip(source, new Uint8Array(await file.arrayBuffer()));
        } catch (err) {
            console.warn(`[library] ${source}:`, err);
            problems.push({ name: source, reason: "This zip could not be read. It may be damaged or protected with a password." });
            return;
        }
        const inner = set.files.filter(isZip);
        if (inner.length > 0 && depth < MAX_NESTING) {
            for (const z of inner) await addZip(z, z.name, depth + 1);
            if (set.models.length === 0) return;
        }
        await add(set, source, file);
    };

    const real = files.filter(f => !isJunk(f.webkitRelativePath || f.name));
    const zips = real.filter(isZip);
    const packed = real.filter(f => /^(rar|7z)$/.test(extOf(f.name)));
    const loose = real.filter(f => !zips.includes(f) && !packed.includes(f));
    for (const f of packed) problems.push({ name: f.name, reason: "Unpack it first, then add the unpacked folder (or make a .zip of it)." });

    let done = 0;
    for (const z of zips) {
        onProgress?.(done++, zips.length, z.name);
        await addZip(z, z.name, 0);
    }
    if (loose.length > 0) {
        const set = filesFromList(loose, "");
        // Readmes next to the zips are not worth a message; a folder without any model is.
        if (set.models.length > 0 || zips.length + packed.length === 0) {
            await add(set, loose[0]?.webkitRelativePath.split("/")[0] || loose[0]?.name || "Files", null);
        }
    }
    return { candidates, problems, game: games.HI3 + games.Ananta === 0 ? null : games.HI3 >= games.Ananta ? "HI3" : "Ananta" };
}
