import type { Character, GameId, Outfit } from "./types";

/**
 * The private model library's list file (`library.json` in each private library repo, SPEC §13).
 * Files are referenced by their git blob id: ids never change, so downloads can be cached forever.
 */
export interface LibraryModel {
    /** "<archive>:<n>", stable across re-imports of the same download. */
    id: string;
    character: string;
    outfit: string;
    /** When it was added (ms since 1970); also the "newest first" order. */
    added: number;
    /** Archive the model lives in; outfits from one download share it. */
    archive: string;
    /** Blob ids of the archive's parts, in order. */
    parts: string[];
    /** Archive size in bytes. */
    size: number;
    /** Path of the model file inside the archive. */
    file: string;
    /** Blob id of the picture (a text file holding a data URL), "" = none. */
    portrait: string;
}

export interface LibraryIndex {
    version: 1;
    models: LibraryModel[];
}

export const EMPTY_INDEX: LibraryIndex = { version: 1, models: [] };

const isSha = (v: unknown): v is string => typeof v === "string" && /^[0-9a-f]{40}$/.test(v);

function isLibraryModel(v: unknown): v is LibraryModel {
    if (typeof v !== "object" || v === null) return false;
    const o = v as Record<string, unknown>;
    return typeof o.id === "string" && typeof o.character === "string" && o.character.length > 0 && typeof o.outfit === "string"
        && typeof o.added === "number" && typeof o.archive === "string" && Array.isArray(o.parts) && o.parts.length > 0 && o.parts.every(isSha)
        && typeof o.size === "number" && typeof o.file === "string" && (o.portrait === "" || isSha(o.portrait));
}

/** Throws when the list is unreadable: treating it as empty would overwrite the real one on the next import. */
export function parseIndex(text: string): LibraryIndex {
    let data: unknown;
    try {
        data = JSON.parse(text);
    } catch {
        throw new Error("The library list (library.json) could not be read.");
    }
    const o = data as { version?: unknown; models?: unknown };
    if (typeof o?.version === "number" && o.version > 1) throw new Error("This library was made by a newer version of this site. Reload the page.");
    if (o?.version !== 1 || !Array.isArray(o.models)) throw new Error("The library list (library.json) could not be read.");
    const models = o.models.filter(isLibraryModel);
    if (models.length < o.models.length) console.warn(`[library] skipped ${o.models.length - models.length} broken entries`);
    return { version: 1, models };
}

export function mergeModels(index: LibraryIndex, add: readonly LibraryModel[]): LibraryIndex {
    const byId = new Map(index.models.map(m => [m.id, m]));
    for (const m of add) byId.set(m.id, m);
    return { version: 1, models: [...byId.values()] };
}

export function removeModels(index: LibraryIndex, ids: readonly string[]): { index: LibraryIndex; unusedArchives: string[] } {
    const gone = index.models.filter(m => ids.includes(m.id));
    const models = index.models.filter(m => !ids.includes(m.id));
    const unusedArchives = [...new Set(gone.map(m => m.archive))].filter(a => !models.some(m => m.archive === a));
    return { index: { version: 1, models }, unusedArchives };
}

/** Directory of a library model in `UpstreamEntry` form (upstream models use a host path here). */
export const LIBRARY_DIR = "library:";

/** Library models as catalog characters: same name = one character with several outfits. */
export function libraryCharacters(game: GameId, index: LibraryIndex, portraits: Readonly<Record<string, string>>): Character[] {
    const groups = new Map<string, LibraryModel[]>();
    for (const m of [...index.models].sort((a, b) => a.added - b.added)) groups.set(m.character, [...(groups.get(m.character) ?? []), m]);
    return [...groups.entries()].map(([name, models], i): Character => {
        const used = new Map<string, number>();
        const outfits = models.map((m, n): Outfit => {
            const count = (used.get(m.outfit) ?? 0) + 1;
            used.set(m.outfit, count);
            return {
                entry: { id: i + 1, name, weaponType: "", element: "", gender: "", rarity: 0, directory: `${LIBRARY_DIR}${game}/${m.id}`, image: portraits[m.portrait] ?? "", pmx: m.file.slice(m.file.lastIndexOf("/") + 1) },
                label: count > 1 ? `${m.outfit} (${count})` : m.outfit,
                isDefault: n === 0
            };
        });
        const base = outfits[0]?.entry;
        if (!base) throw new Error("empty group"); // groups always hold at least one model
        return { key: `${game}/${name}`, game, base, outfits, aliases: [`${game} ${name}`] };
    });
}

/** The id git gives this file content, computed here to save one upload request per picture. */
export async function gitBlobSha(content: Uint8Array): Promise<string> {
    const head = new TextEncoder().encode(`blob ${content.length}\0`);
    const all = new Uint8Array(head.length + content.length);
    all.set(head);
    all.set(content, head.length);
    const hash = new Uint8Array(await crypto.subtle.digest("SHA-1", all));
    return [...hash].map(b => b.toString(16).padStart(2, "0")).join("");
}
