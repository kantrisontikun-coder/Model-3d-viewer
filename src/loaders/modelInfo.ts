import { PmdReader } from "babylon-mmd/esm/Loader/Parser/pmdReader";
import { PmxReader } from "babylon-mmd/esm/Loader/Parser/pmxReader";

export interface ModelInfo {
    /** Texture paths as written in the file. */
    textures: string[];
    bones: string[];
}

/** Reads texture paths and bone names from a PMX/PMD file; null when it can't be read (logged). */
export async function readModelInfo(kind: "pmx" | "pmd", data: Uint8Array): Promise<ModelInfo | null> {
    try {
        const buf = data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer;
        const obj = kind === "pmx" ? await PmxReader.ParseAsync(buf) : await PmdReader.ParseAsync(buf);
        return { textures: obj.textures.slice(), bones: obj.bones.map(b => b.name) };
    } catch (err) {
        console.warn("[local model] a model file could not be inspected:", err);
        return null;
    }
}
