import { ViewerMaterialBuilder } from "../loaders/viewerMaterialBuilder";
import { LibraryKeyError } from "../loaders/githubLibrary";
import { storeArchive } from "../loaders/libraryFiles";
import type { ImportArchive, ImportCandidate } from "../loaders/libraryImport";
import type { LocalFileSet } from "../loaders/localFiles";
import { modelFolder } from "../loaders/localFiles";
import { loadLocalModelContainer } from "../loaders/modelLoader";
import { createCharacterMaterialCallback } from "../rendering/materials";
import { captureFace } from "../scene/snapshot";
import type { ViewerScene } from "../scene/viewerScene";
import { CLASSIC_SETTINGS } from "../shared/renderSettings";
import type { LibraryGameId } from "../shared/librarySetup";
import type { ModelLibrary } from "./modelLibrary";
import { messageOf } from "./modelLibrary";
import type { AppState, LibraryRow, LibraryState } from "./state";
import type { Store } from "./store";
import type { Toaster } from "./toaster";

/** Wait after a model appears so textures and shaders are ready for its picture. */
const SETTLE_MS = 1200;
const PICTURE_SIZE = 256;

/**
 * "Whole game at once" (SPEC §13): looks through the picked downloads, lets the owner confirm the
 * names, then opens each model once to take its picture and stores it in the private library.
 * Every finished model is saved right away, so stopping or losing the connection keeps the rest.
 */
export class LibraryImporter {
    private _archives = new Map<string, ImportArchive>();
    private _candidates = new Map<string, ImportCandidate>();
    private _abort: AbortController | null = null;

    public constructor(
        private readonly _viewer: ViewerScene,
        private readonly _library: ModelLibrary,
        private readonly _store: Store<AppState>,
        private readonly _toaster: Toaster,
        /** Models are about to be shown one after the other: stop other loads. */
        private readonly _onBegin: () => void,
        /** Done: show the first added character, or nothing when none was added. */
        private readonly _onEnd: (game: LibraryGameId, character: string | null) => void
    ) {}

    public async scan(files: readonly File[]): Promise<void> {
        if (files.length === 0 || this._store.get().library.busy) return;
        const title = "Looking through your files…";
        this._patch({ busy: { title, detail: "", percent: 0, canStop: false }, review: null });
        try {
            const { scanForLibrary } = await import("../loaders/libraryImport");
            const found = await scanForLibrary(files, (done, total, name) => this._patch({ busy: { title, detail: name, percent: done / total * 100, canStop: false } }));
            this._candidates = new Map(found.candidates.map(c => [`${c.archive.id}:${c.index}`, c]));
            this._archives = new Map(found.candidates.map(c => [c.archive.id, c.archive]));
            const game = found.game && this._library.context(found.game) ? found.game : this._store.get().library.games[0]?.game;
            if (!game) throw new Error("Connect your library first.");
            const rows = [...this._candidates].map(([id, c]): LibraryRow =>
                ({ id, use: c.isCharacter, character: c.character, outfit: c.outfit, source: c.source, isCharacter: c.isCharacter }));
            this._patch({ busy: null, review: { game, rows, problems: found.problems } });
        } catch (err) {
            console.error("[library] scan failed:", err);
            this._patch({ busy: null });
            this._toaster.show("error", `Your files could not be read. ${messageOf(err)}`);
        }
    }

    public cancelReview(): void {
        this._candidates.clear();
        this._archives.clear();
        this._patch({ review: null });
    }

    /** Stops the upload; the models saved so far stay in the library. */
    public stop(): void {
        this._abort?.abort();
    }

    public async add(game: LibraryGameId, rows: readonly LibraryRow[]): Promise<void> {
        const ctx = this._library.context(game);
        const wanted = rows.filter(r => r.use);
        if (!ctx || wanted.length === 0) return;
        this._onBegin();
        const abort = this._abort = new AbortController();
        this._patch({ review: null });
        const groups = new Map<string, LibraryRow[]>();
        for (const r of wanted) {
            const archive = r.id.split(":")[0] ?? "";
            groups.set(archive, [...(groups.get(archive) ?? []), r]);
        }
        const problems: string[] = [];
        let done = 0;
        let added = 0;
        let first: string | null = null;
        const step = (detail: string, part: number): void => this._patch({
            busy: { title: `Adding to your library, ${Math.min(done + 1, wanted.length)} of ${wanted.length}`, detail, percent: (done + part) / wanted.length * 100, canStop: true }
        });
        try {
            for (const [archiveId, group] of groups) {
                if (abort.signal.aborted) break;
                const archive = this._archives.get(archiveId);
                if (!archive) continue;
                const label = group[0]?.character ?? "";
                step(`${label}: taking a picture`, 0);
                const models = await this._photograph(archive, group, problems);
                if (models.length > 0) {
                    const index = await storeArchive(ctx, { archive: archiveId, data: archive.data, models }, {
                        signal: abort.signal,
                        onProgress: f => step(`${label}: uploading`, (0.2 + f * 0.8) * group.length)
                    });
                    await this._library.update(game, index);
                    first ??= models[0]?.character ?? null;
                    added += models.length;
                }
                done += group.length;
            }
        } catch (err) {
            if (!abort.signal.aborted) {
                console.error("[library] import stopped:", err);
                this._toaster.show("error", `Stopped after ${added} of ${wanted.length} models. ${messageOf(err)} The finished ones are saved; add the same files again to continue.`,
                    err instanceof LibraryKeyError ? { label: "New key", run: () => this._library.openConnect() } : undefined);
            }
        } finally {
            this._abort = null;
            this._candidates.clear();
            this._archives.clear();
            this._patch({ busy: null });
        }
        if (first) this._toaster.show("info", `Library updated: ${added} of ${wanted.length} models added.`);
        for (const p of problems) this._toaster.show("warning", p);
        this._onEnd(game, first);
    }

    /** Opens each model of an archive once and takes its picture; broken models are left out. */
    private async _photograph(archive: ImportArchive, rows: readonly LibraryRow[], problems: string[]): Promise<{ index: number; file: string; character: string; outfit: string; portrait: string }[]> {
        const { filesFromZip } = await import("../loaders/zipFiles");
        const set: LocalFileSet = await filesFromZip("", new Uint8Array(await archive.data.arrayBuffer()));
        const out = [];
        for (const row of rows) {
            const c = this._candidates.get(row.id);
            const model = c && set.models.find(m => m.path === c.file);
            if (!c || !model || model.kind === "vrm") continue;
            const name = row.character.trim() || c.character;
            try {
                const builder = new ViewerMaterialBuilder();
                builder.prepare([]);
                builder.afterBuildSingleMaterial = createCharacterMaterialCallback(() => CLASSIC_SETTINGS.alphaMode);
                const container = await loadLocalModelContainer({
                    file: model.file, kind: model.kind, rootUrl: modelFolder(model), referenceFiles: set.files, scene: this._viewer.scene, materialBuilder: builder
                });
                const shown = this._viewer.showModel(container);
                await new Promise(r => setTimeout(r, SETTLE_MS));
                const portrait = await captureFace(this._viewer, shown, PICTURE_SIZE);
                if (builder.missingTextures.length > 0) problems.push(`${name}: ${builder.missingTextures.length} textures are missing in the download, so parts may look white.`);
                out.push({ index: c.index, file: c.file, character: name, outfit: row.outfit.trim() || "Default", portrait });
            } catch (err) {
                console.error(`[library] ${c.source} → ${c.file}:`, err);
                problems.push(`${name} could not be opened and was left out. ${messageOf(err)}`);
            }
        }
        return out;
    }

    private _patch(p: Partial<LibraryState>): void {
        this._store.set({ library: { ...this._store.get().library, ...p } });
    }
}
