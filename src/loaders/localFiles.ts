import { strFromU8, unzip, unzipSync } from "fflate";
import type { Unzipped } from "fflate";
import { PmdReader } from "babylon-mmd/esm/Loader/Parser/pmdReader";
import { PmxReader } from "babylon-mmd/esm/Loader/Parser/pmxReader";

/** A model file inside a local file set. */
export interface LocalModelFile {
    /** Path inside the set, e.g. "Mint/Mint.pmx". */
    path: string;
    kind: "pmx" | "pmd" | "bpmx";
    file: File;
}

/** Files of one local model source (zip, folder or single file), with paths preserved (SPEC §8). */
export interface LocalFileSet {
    /** Shown in the UI, e.g. the zip name. */
    label: string;
    /** Every file, with `webkitRelativePath` set to its path in the set (babylon-mmd matches textures by it). */
    files: File[];
    models: LocalModelFile[];
}

/** Size of a zip's contents once unpacked, read without unpacking (for the large-file guard). */
export function zipUnpackedSize(data: Uint8Array): number {
    let total = 0;
    unzipSync(data, {
        filenameDecoder: raw => strFromU8(raw, true),
        filter: f => {
            total += f.originalSize;
            return false; // list only
        }
    });
    return total;
}

const MIME: Record<string, string> = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", bmp: "image/bmp", gif: "image/gif", webp: "image/webp", tga: "image/x-tga", dds: "image/vnd-ms.dds" };

function extOf(path: string): string {
    const dot = path.lastIndexOf(".");
    return dot < 0 ? "" : path.slice(dot + 1).toLowerCase();
}

function folderOf(path: string): string {
    const i = path.lastIndexOf("/");
    return i < 0 ? "" : path.slice(0, i + 1);
}

/** Wraps bytes as a File whose relative path is `path` (constructed Files have an empty one). */
function makeFile(data: Uint8Array, path: string): File {
    const name = path.slice(path.lastIndexOf("/") + 1);
    const file = new File([data as BlobPart], name, { type: MIME[extOf(path)] ?? "" });
    Object.defineProperty(file, "webkitRelativePath", { value: path });
    return file;
}

/** Hidden/system entries that zip tools on macOS and Windows add. */
function isJunk(path: string): boolean {
    return path.endsWith("/") || path.startsWith("__MACOSX/") || path.includes("/__MACOSX/")
        || /(^|\/)\._/.test(path) || /(^|\/)(\.DS_Store|Thumbs\.db|desktop\.ini)$/i.test(path);
}

function modelKind(path: string): LocalModelFile["kind"] | null {
    const e = extOf(path);
    return e === "pmx" || e === "pmd" || e === "bpmx" ? e : null;
}

function normalize(path: string): string {
    const out: string[] = [];
    for (const part of path.replace(/\\/g, "/").split("/")) {
        if (part === "" || part === ".") continue;
        if (part === "..") out.pop();
        else out.push(part);
    }
    return out.join("/").toUpperCase();
}

/**
 * Zips made on Japanese/Chinese/Korean Windows store file names in the local code page, not
 * UTF-8, and don't say which. Wrongly decoded names would not match the PMX's texture paths
 * (the model would load white), so each candidate encoding is scored by how many of the
 * PMX/PMD texture paths it makes resolvable. UTF-8-flagged names are always UTF-8.
 */
const NAME_ENCODINGS = ["utf-8", "shift_jis", "gbk", "big5", "euc-kr"] as const;

async function texturePathsOf(kind: "pmx" | "pmd", data: Uint8Array): Promise<string[]> {
    try {
        const buf = data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength);
        const obj = kind === "pmx" ? await PmxReader.ParseAsync(buf) : await PmdReader.ParseAsync(buf);
        return obj.textures.slice();
    } catch (err) {
        console.warn("[local model] could not read the texture list of a model file (encoding check skips it):", err);
        return [];
    }
}

function decodeAll(rawNames: ReadonlyMap<string, Uint8Array>, enc: string): Map<string, string> | null {
    const out = new Map<string, string>();
    try {
        const dec = new TextDecoder(enc, { fatal: true });
        for (const [key, raw] of rawNames) out.set(key, dec.decode(raw));
    } catch {
        return null; // not valid in this encoding
    }
    return out;
}

/** Unpacks a zip in memory (fflate) and returns its files with paths preserved (SPEC §8). */
export async function filesFromZip(label: string, data: Uint8Array): Promise<LocalFileSet> {
    // Non-UTF-8 names get a temporary latin1 key; their raw bytes are kept to decode properly below.
    const rawNames = new Map<string, Uint8Array>();
    const entries = await new Promise<Unzipped>((resolve, reject) => {
        unzip(data, {
            filenameDecoder: raw => {
                const key = strFromU8(raw, true);
                rawNames.set(key, raw.slice());
                return key;
            }
        }, (err, out) => (err ? reject(new Error(`The zip file could not be read (${err.message}).`)) : resolve(out)));
    });

    let names = new Map<string, string>(); // fflate key → real path
    const nonAscii = [...rawNames.values()].some(raw => raw.some(b => b > 0x7f));
    if (nonAscii) {
        const modelEntries = Object.keys(entries).filter(k => {
            const kind = modelKind(k);
            return kind === "pmx" || kind === "pmd";
        });
        const textureLists = await Promise.all(modelEntries.map(async k => {
            const bytes = entries[k];
            return { key: k, paths: bytes ? await texturePathsOf(modelKind(k) as "pmx" | "pmd", bytes) : [] };
        }));
        let best = -1;
        for (const enc of NAME_ENCODINGS) {
            const decoded = decodeAll(rawNames, enc);
            if (!decoded) continue;
            const real = (k: string): string => decoded.get(k) ?? k;
            const available = new Set(Object.keys(entries).map(k => normalize(real(k))));
            let score = 0;
            for (const list of textureLists) {
                const dir = folderOf(real(list.key));
                for (const p of list.paths) if (available.has(normalize(dir + p))) score++;
            }
            if (score > best) {
                best = score;
                names = decoded;
            }
        }
    }

    const files: File[] = [];
    const models: LocalModelFile[] = [];
    for (const [key, bytes] of Object.entries(entries)) {
        const path = (names.get(key) ?? key).replace(/\\/g, "/");
        if (isJunk(path)) continue;
        const file = makeFile(bytes, path);
        files.push(file);
        const kind = modelKind(path);
        if (kind) models.push({ path, kind, file });
    }
    return { label, files, models };
}

/**
 * Files from a folder picker or a drop. Folder entries already carry `webkitRelativePath`
 * (pickers) or are given one by `filesFromDataTransfer`; single files use their own name.
 */
export function filesFromList(list: readonly File[], label: string): LocalFileSet {
    const files: File[] = [];
    const models: LocalModelFile[] = [];
    for (const f of list) {
        const path = (f.webkitRelativePath || f.name).replace(/\\/g, "/");
        if (isJunk(path)) continue;
        if (!f.webkitRelativePath) Object.defineProperty(f, "webkitRelativePath", { value: path });
        files.push(f);
        const kind = modelKind(path);
        if (kind) models.push({ path, kind, file: f });
    }
    return { label, files, models };
}

/** Folder of a model inside its set: the root URL babylon-mmd resolves texture paths against. */
export function modelFolder(model: LocalModelFile): string {
    return folderOf(model.path);
}

export function isZip(f: File): boolean {
    return extOf(f.name) === "zip";
}

/** Reads dropped items, walking into dropped folders (Chromium, Firefox, Safari). */
export async function filesFromDataTransfer(dt: DataTransfer): Promise<File[]> {
    const entries = [...dt.items].map(i => i.webkitGetAsEntry?.() ?? null).filter((e): e is FileSystemEntry => e !== null);
    if (entries.length === 0) return [...dt.files];
    const out: File[] = [];
    const walk = async (entry: FileSystemEntry): Promise<void> => {
        if (entry.isFile) {
            const file = await new Promise<File>((res, rej) => (entry as FileSystemFileEntry).file(res, rej));
            Object.defineProperty(file, "webkitRelativePath", { value: entry.fullPath.replace(/^\/+/, "") });
            out.push(file);
        } else if (entry.isDirectory) {
            const reader = (entry as FileSystemDirectoryEntry).createReader();
            // readEntries returns at most ~100 entries per call: keep reading until empty.
            for (;;) {
                const batch = await new Promise<FileSystemEntry[]>((res, rej) => reader.readEntries(res, rej));
                if (batch.length === 0) break;
                for (const child of batch) await walk(child);
            }
        }
    };
    for (const e of entries) await walk(e);
    return out;
}
