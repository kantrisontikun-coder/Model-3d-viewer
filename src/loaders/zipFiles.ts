import { strFromU8, unzip, unzipSync } from "fflate";
import type { Unzipped } from "fflate";
import { PmdReader } from "babylon-mmd/esm/Loader/Parser/pmdReader";
import { PmxReader } from "babylon-mmd/esm/Loader/Parser/pmxReader";

import type { LocalFileSet, LocalModelFile } from "./localFiles";
import { folderOf, isJunk, makeFile, modelKind, normalize } from "./localFiles";

/* Zip reading for local models (SPEC §8). Separate module so fflate loads only when needed. */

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
