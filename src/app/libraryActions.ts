import type { ViewerScene } from "../scene/viewerScene";
import type { LibraryGameId } from "../shared/librarySetup";
import { isLibraryGame } from "../shared/librarySetup";
import type { Character } from "../shared/types";
import type { LibraryActions } from "./actions";
import type { CharacterLoader } from "./characterLoader";
import { LibraryImporter } from "./libraryImporter";
import type { ModelLibrary } from "./modelLibrary";
import { messageOf } from "./modelLibrary";
import { clearHash } from "./router";
import type { AppState, LibraryRow } from "./state";
import type { Store } from "./store";
import type { Toaster } from "./toaster";

/** The library buttons of the UI (SPEC §13): wires `ModelLibrary` and `LibraryImporter` to the viewer. */
export class LibraryControls implements LibraryActions {
    private readonly _importer: LibraryImporter;

    public constructor(
        private readonly _viewer: ViewerScene,
        private readonly _library: ModelLibrary,
        private readonly _loader: CharacterLoader,
        private readonly _store: Store<AppState>,
        private readonly _toaster: Toaster
    ) {
        this._importer = new LibraryImporter(_viewer, _library, _store, _toaster, () => {
            _loader.cancel();
            _store.set({ inspector: null, panelOpen: false });
        }, (game, character) => {
            const back = this._store.get().current;
            if (character !== null) this._show(game, character);
            else if (back) void _loader.load(back.character, back.outfitIndex); // the previews replaced the shown model
            else _viewer.disposeModel();
        });
    }

    public openConnect(): void { this._library.openConnect(); }
    public closeConnect(): void { this._library.closeConnect(); }
    public connect(key: string): void { void this._library.connect(key); }
    public disconnect(): void { this._library.disconnect(); }
    public scan(files: readonly File[]): void { void this._importer.scan(files); }
    public cancelReview(): void { this._importer.cancelReview(); }
    public add(game: LibraryGameId, rows: readonly LibraryRow[]): void { void this._importer.add(game, rows); }
    public stop(): void { this._importer.stop(); }

    public renameCurrent(character: string, outfit: string): void {
        const cur = this._current();
        if (!cur) return;
        this._library.rename(cur.entry, character, outfit).then(m => {
            this._show(cur.game, m.character, cur.entry.directory);
            this._toaster.show("info", "Name saved.");
        }).catch((err: unknown) => this._fail("The name could not be saved.", err));
    }

    public removeCurrent(): void {
        const cur = this._current();
        if (!cur) return;
        this._library.remove(cur.entry).then(() => {
            this._viewer.disposeModel();
            clearHash();
            const left = this._store.get().byGame[cur.game].length > 0;
            this._store.set({ current: null, canPose: false, poseMode: false, missingTextures: [], tab: left ? cur.game : "All", panelOpen: true, inspector: null });
            this._toaster.show("info", `${cur.name} was removed from the library.`);
        }).catch((err: unknown) => this._fail("The model could not be removed.", err));
    }

    /** Shows a character of the library; `directory` picks one of its outfits. */
    private _show(game: LibraryGameId, character: string, directory?: string): void {
        const c: Character | undefined = this._library.characters()[game]?.find(x => x.base.name === character);
        if (!c) return;
        const index = directory ? c.outfits.findIndex(o => o.entry.directory === directory) : 0;
        void this._loader.load(c, Math.max(0, index));
    }

    private _current(): { game: LibraryGameId; name: string; entry: Character["base"] } | null {
        const cur = this._store.get().current;
        const outfit = cur?.character.outfits[cur.outfitIndex];
        return cur && outfit && isLibraryGame(cur.character.game) ? { game: cur.character.game, name: cur.character.base.name, entry: outfit.entry } : null;
    }

    private _fail(what: string, err: unknown): void {
        console.error("[library]", what, err);
        this._toaster.show("error", `${what} ${messageOf(err)}`);
    }
}
