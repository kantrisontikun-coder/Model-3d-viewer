import { folderOf, normalize } from "./localFiles";

export interface ModelTextures {
    /** Path of the model file inside the file set. */
    path: string;
    /** Texture paths as written in the model file. */
    textures: readonly string[];
}

/**
 * Decides whether a file set (a "whole game" zip or folder) holds several independent models that
 * can be stored one by one, so opening one character does not download all of them (SPEC §13).
 * Returns the folders to store separately, or [""] = keep everything together. With `trim` a single
 * model's folder is returned too, leaving out unrelated files around it (unpacked folders).
 */
export function splitRoots(files: readonly string[], models: readonly ModelTextures[], trim = false): string[] {
    const dirs = [...new Set(models.map(m => folderOf(m.path)))].sort((a, b) => a.length - b.length);
    // A folder inside another model's folder (weapons, variants) belongs to that model.
    const roots = dirs.filter((d, i) => !dirs.slice(0, i).some(parent => d.startsWith(parent)));
    if (roots.length < 2 && !trim) return [""];

    const existing = new Set(files.map(normalize));
    for (const m of models) {
        const root = normalize(roots.find(r => m.path.startsWith(r)) ?? "") + "/";
        for (const t of m.textures) {
            const full = normalize(folderOf(m.path) + t);
            if (existing.has(full) && !full.startsWith(root)) return [""]; // shares files with its neighbours
        }
    }
    return roots.sort();
}
