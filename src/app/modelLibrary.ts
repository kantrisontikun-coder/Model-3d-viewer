import { browserBlobCache, clearBlobCache } from "../loaders/blobCache";
import { GithubLibrary, LibraryKeyError } from "../loaders/githubLibrary";
import type { LibraryContext } from "../loaders/libraryFiles";
import { downloadArchive, loadPortraits, removeFromLibrary, renameInLibrary } from "../loaders/libraryFiles";
import type { LocalFileSet, LocalModelFile } from "../loaders/localFiles";
import type { LibraryIndex, LibraryModel } from "../shared/libraryIndex";
import { libraryCharacters, LIBRARY_DIR } from "../shared/libraryIndex";
import type { LibraryGameId } from "../shared/librarySetup";
import { LIBRARY_GAMES } from "../shared/librarySetup";
import type { Character, UpstreamEntry } from "../shared/types";
import { loadLibraryKey, saveLibraryKey } from "./settings";
import type { AppState, LibraryState } from "./state";
import type { Store } from "./store";
import type { Toaster } from "./toaster";

interface Shelf {
    ctx: LibraryContext;
    index: LibraryIndex;
    /** Pictures by blob id. */
    portraits: Record<string, string>;
}

/**
 * The owner's private model library (SPEC §13): connects with the key kept in this browser, turns
 * each game's list into catalog characters, and opens models from it. Adding: `LibraryImporter`.
 */
export class ModelLibrary {
    private readonly _shelves = new Map<LibraryGameId, Shelf>();
    /** Settles when the connection attempt of this visit is over. */
    public ready: Promise<void> = Promise.resolve();

    public constructor(
        private readonly _store: Store<AppState>,
        private readonly _toaster: Toaster,
        /** The library's characters changed. */
        private readonly _onChange: () => void
    ) {}

    public get hasKey(): boolean {
        return loadLibraryKey() !== "";
    }

    /** Connects with the saved key, if there is one. */
    public start(): void {
        const key = loadLibraryKey();
        if (!key) return;
        this.ready = this._connect(key).catch((err: unknown) => {
            console.warn("[library] connection failed:", err);
            this._patch({ status: "off", error: messageOf(err) });
            this._toaster.show("warning", `Your library could not be opened. ${messageOf(err)}`, err instanceof LibraryKeyError
                ? { label: "New key", run: () => this.openConnect() }
                : { label: "Retry", run: () => this.start() });
        });
    }

    public openConnect(): void {
        this._patch({ connectOpen: true });
    }

    public closeConnect(): void {
        this._patch({ connectOpen: false, error: "" });
    }

    /** Connects with a key the owner just pasted and keeps it in this browser. */
    public async connect(rawKey: string): Promise<void> {
        const key = rawKey.trim();
        if (!key) return;
        try {
            await this._connect(key);
        } catch (err) {
            console.warn("[library] connection failed:", err);
            this._patch({ status: "off", error: messageOf(err) });
            return;
        }
        if (!saveLibraryKey(key)) this._toaster.show("warning", "This browser can't keep the key, so you will have to connect again next time.");
        // Ask the browser not to clear the key and the kept models when space runs low.
        void navigator.storage?.persist?.().catch(() => false);
        this._patch({ connectOpen: false, error: "" });
        const names = this._store.get().library.games.map(g => g.game).join(" and ");
        this._toaster.show("info", `Library connected (${names}).`);
    }

    /** Forgets the key and every library file kept in this browser. The library itself is untouched. */
    public disconnect(): void {
        saveLibraryKey("");
        void clearBlobCache();
        this._shelves.clear();
        this._patch({ status: "off", games: [], error: "" });
        this._onChange();
        this._toaster.show("info", "Library disconnected on this device. Your models are still in the library.");
    }

    public characters(): Partial<Record<LibraryGameId, Character[]>> {
        const out: Partial<Record<LibraryGameId, Character[]>> = {};
        for (const [game, s] of this._shelves) out[game] = libraryCharacters(game, s.index, s.portraits);
        return out;
    }

    /** The store of one game for the importer; undefined = the key has no access to it. */
    public context(game: LibraryGameId): LibraryContext | undefined {
        return this._shelves.get(game)?.ctx;
    }

    /** A game's list changed (models added, renamed or removed). */
    public async update(game: LibraryGameId, index: LibraryIndex): Promise<void> {
        const shelf = this._shelves.get(game);
        if (!shelf) return;
        shelf.index = index;
        shelf.portraits = await loadPortraits(shelf.ctx, index);
        this._publish();
    }

    /** Downloads (or takes from this device) the files of a library model. */
    public async open(entry: UpstreamEntry, onProgress: (percent: number) => void): Promise<{ set: LocalFileSet; model: LocalModelFile }> {
        const { shelf, model } = this._find(entry);
        const data = await downloadArchive(shelf.ctx, model, f => onProgress(f * 100));
        const { filesFromZip } = await import("../loaders/zipFiles");
        const set = await filesFromZip(model.character, data);
        const file = set.models.find(m => m.path === model.file);
        if (!file) throw new Error("The model file is missing in the library. Remove this model and add it again.");
        return { set, model: file };
    }

    /** New names for one model; the same character name puts models together as outfits. */
    public async rename(entry: UpstreamEntry, character: string, outfit: string): Promise<LibraryModel> {
        const { game, shelf, model } = this._find(entry);
        const index = await renameInLibrary(shelf.ctx, model.id, { character, outfit });
        await this.update(game, index);
        return index.models.find(m => m.id === model.id) ?? model;
    }

    public async remove(entry: UpstreamEntry): Promise<void> {
        const { game, shelf, model } = this._find(entry);
        await this.update(game, await removeFromLibrary(shelf.ctx, [model.id]));
    }

    private async _connect(key: string): Promise<void> {
        this._patch({ status: "connecting", error: "" });
        const lib = new GithubLibrary(key);
        const owner = await lib.login();
        const found = await Promise.all(LIBRARY_GAMES.map(async ({ game, repo: name }) => {
            const repo = await lib.openRepo(owner, name);
            return repo ? { game, ctx: { lib, repo, cache: browserBlobCache }, index: await lib.readIndex(repo) } : null;
        }));
        const shelves = found.filter(f => f !== null);
        if (shelves.length === 0) {
            throw new Error(`The key works, but it can't see your library. Create it again and pick ${LIBRARY_GAMES.map(g => g.repo).join(" and ")} under “Repository access”.`);
        }
        this._shelves.clear();
        for (const { game, ctx, index } of shelves) this._shelves.set(game, { ctx, index, portraits: {} });
        this._publish();
        // Pictures come after the names, so the lists show at once.
        void Promise.all([...this._shelves.values()].map(async s => { s.portraits = await loadPortraits(s.ctx, s.index); })).then(() => this._publish());
    }

    private _publish(): void {
        this._patch({
            status: "on",
            games: [...this._shelves].map(([game, s]) => ({
                game,
                models: s.index.models.length,
                bytes: [...new Map(s.index.models.map(m => [m.archive, m.size])).values()].reduce((a, b) => a + b, 0)
            }))
        });
        this._onChange();
    }

    private _find(entry: UpstreamEntry): { game: LibraryGameId; shelf: Shelf; model: LibraryModel } {
        const [game, id] = entry.directory.slice(LIBRARY_DIR.length).split("/") as [LibraryGameId, string];
        const shelf = this._shelves.get(game);
        const model = shelf?.index.models.find(m => m.id === id);
        if (!shelf || !model) throw new Error("This model is not in the library any more.");
        return { game, shelf, model };
    }

    private _patch(p: Partial<LibraryState>): void {
        this._store.set({ library: { ...this._store.get().library, ...p } });
    }
}

export function messageOf(err: unknown): string {
    return err instanceof Error ? err.message : String(err);
}
