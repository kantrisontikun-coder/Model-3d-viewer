import type { LibraryIndex, LibraryModel } from "../shared/libraryIndex";
import { gitBlobSha, mergeModels, removeModels } from "../shared/libraryIndex";
import type { GithubLibrary, LibraryFile, LibraryRepo } from "./githubLibrary";

/* Storing and loading whole archives in the private library (SPEC §13). */

/** Keeps downloaded files on this device. Blob ids never change, so entries never go stale. */
export interface BlobCache {
    get(sha: string): Promise<Uint8Array | null>;
    put(sha: string, bytes: Uint8Array): Promise<void>;
}

export interface LibraryContext {
    lib: GithubLibrary;
    repo: LibraryRepo;
    cache: BlobCache;
}

/** Well under GitHub's 100 MB per file; also keeps one failed request cheap to repeat. */
const PART_SIZE = 16 * 1024 * 1024;

export interface NewArchive {
    archive: string;
    data: Blob;
    models: { index: number; file: string; character: string; outfit: string; /** data URL, "" = none */ portrait: string }[];
}

const partPath = (archive: string, i: number): string => `models/${archive}/${String(i + 1).padStart(2, "0")}.part`;
const portraitPath = (sha: string): string => `portraits/${sha}.txt`;

/** Uploads one archive with its models and saves them in the list; returns the new list. */
export async function storeArchive(ctx: LibraryContext, item: NewArchive, opts: { partSize?: number; now?: number; signal?: AbortSignal; onProgress?: (fraction: number) => void } = {}): Promise<LibraryIndex> {
    const { lib, repo, cache } = ctx;
    const partSize = opts.partSize ?? PART_SIZE;
    let parts = (await lib.readIndex(repo)).models.find(m => m.archive === item.archive)?.parts;
    const files: LibraryFile[] = [];
    if (!parts) {
        parts = [];
        for (let at = 0; at < item.data.size; at += partSize) {
            const bytes = new Uint8Array(await item.data.slice(at, at + partSize).arrayBuffer());
            const sha = await lib.writeBlob(repo, bytes, opts.signal);
            await cache.put(sha, bytes);
            files.push({ path: partPath(item.archive, parts.length), sha });
            parts.push(sha);
            opts.onProgress?.(Math.min(1, (at + bytes.length) / item.data.size));
        }
    }
    const models: LibraryModel[] = [];
    for (const m of item.models) {
        let portrait = "";
        if (m.portrait) {
            const bytes = new TextEncoder().encode(m.portrait);
            portrait = await gitBlobSha(bytes);
            await cache.put(portrait, bytes);
            files.push({ path: portraitPath(portrait), content: m.portrait });
        }
        models.push({
            id: `${item.archive}:${m.index}`, character: m.character, outfit: m.outfit, added: (opts.now ?? Date.now()) + m.index,
            archive: item.archive, parts, size: item.data.size, file: m.file, portrait
        });
    }
    opts.signal?.throwIfAborted();
    const names = [...new Set(models.map(m => m.character))].join(", ");
    return await lib.save(repo, `Add ${names}`, current => ({ index: mergeModels(current, models), files }));
}

async function readCached(ctx: LibraryContext, sha: string, onBytes?: (n: number) => void): Promise<Uint8Array> {
    const kept = await ctx.cache.get(sha);
    if (kept) {
        onBytes?.(kept.length);
        return kept;
    }
    const bytes = await ctx.lib.readBlob(ctx.repo, sha, onBytes);
    await ctx.cache.put(sha, bytes);
    return bytes;
}

/** The archive a model lives in, from this device when it was opened before. */
export async function downloadArchive(ctx: LibraryContext, model: LibraryModel, onProgress?: (fraction: number) => void): Promise<Uint8Array> {
    let got = 0;
    const onBytes = (n: number): void => {
        got += n;
        onProgress?.(Math.min(1, got / model.size));
    };
    const parts = await Promise.all(model.parts.map(sha => readCached(ctx, sha, onBytes)));
    const total = parts.reduce((n, p) => n + p.length, 0);
    if (total !== model.size) throw new Error("The download is incomplete. Try again.");
    if (parts.length === 1 && parts[0]) return parts[0];
    const out = new Uint8Array(total);
    let at = 0;
    for (const p of parts) { out.set(p, at); at += p.length; }
    return out;
}

/** Pictures of all models, by blob id. A picture that fails to load is left out (logged). */
export async function loadPortraits(ctx: LibraryContext, index: LibraryIndex): Promise<Record<string, string>> {
    const out: Record<string, string> = {};
    const todo = [...new Set(index.models.map(m => m.portrait).filter(Boolean))];
    const worker = async (): Promise<void> => {
        for (let sha = todo.shift(); sha; sha = todo.shift()) {
            try {
                out[sha] = new TextDecoder().decode(await readCached(ctx, sha));
            } catch (err) {
                console.warn("[library] picture could not be loaded:", err);
            }
        }
    };
    await Promise.all(Array.from({ length: 6 }, worker));
    return out;
}

/** New names for one model; the same character name puts models together as outfits. */
export async function renameInLibrary(ctx: LibraryContext, id: string, names: { character: string; outfit: string }): Promise<LibraryIndex> {
    return await ctx.lib.save(ctx.repo, "Rename a model", current => {
        const model = current.models.find(m => m.id === id);
        if (!model) throw new Error("This model is not in the library any more.");
        const changed = { ...model, character: names.character.trim() || model.character, outfit: names.outfit.trim() || "Default" };
        return { index: mergeModels(current, [changed]), files: [] };
    });
}

/** Removes models from the list, and their files once nothing uses them. */
export async function removeFromLibrary(ctx: LibraryContext, ids: readonly string[]): Promise<LibraryIndex> {
    return await ctx.lib.save(ctx.repo, "Remove models", current => {
        const { index, unusedArchives } = removeModels(current, ids);
        const files: LibraryFile[] = [];
        for (const a of unusedArchives) {
            const parts = current.models.find(m => m.archive === a)?.parts ?? [];
            parts.forEach((_, i) => files.push({ path: partPath(a, i), sha: null }));
        }
        const usedPictures = new Set(index.models.map(m => m.portrait));
        for (const p of new Set(current.models.map(m => m.portrait))) {
            if (p && !usedPictures.has(p)) files.push({ path: portraitPath(p), sha: null });
        }
        return { index, files };
    });
}
