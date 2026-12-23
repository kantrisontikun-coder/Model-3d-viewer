import { buildCatalog, EXTRA_BY_TAB } from "../loaders/catalog";
import type { Catalog } from "../loaders/catalog";
import { fetchOverrides } from "../loaders/overrides";
import type { Overrides } from "../loaders/overrides";
import { filesFromDataTransfer, isZip } from "../loaders/localFiles";
import { fetchUpstreamLists } from "../loaders/upstreamLists";
import type { ViewerScene } from "../scene/viewerScene";
import type { SheetMode } from "../shared/sheetModes";
import type { RenderSettings } from "../shared/renderSettings";
import { BRAND_NAME } from "../shared/brand";
import { isLibraryLink } from "../shared/librarySetup";
import { toSlug } from "../shared/slug";
import type { Backdrop, CameraView, Character, GameId } from "../shared/types";
import { GAME_IDS } from "../shared/types";
import type { AppActions } from "./actions";
import { CharacterLoader } from "./characterLoader";
import { catalogList, matchesRarity, toggleFilterIn } from "./panelList";
import { parseHash } from "./router";
import { CharacterSearch } from "./search";
import { LibraryControls } from "./libraryActions";
import { LoadingStatus } from "./loadingStatus";
import { LocalModels } from "./localModels";
import { Look } from "./look";
import { ModelLibrary } from "./modelLibrary";
import { PoseMode } from "./poseMode";
import { loadBackdrop, saveBackdrop, takeFirstVisitHint } from "./settings";
import { ReferenceSheets } from "./referenceSheets";
import type { AppState, CatalogTab, FilterEntry, InspectorTab, RarityFilter, SheetDetails, SortKey } from "./state";
import { Store } from "./store";
import { createInitialState } from "./state";
import { Toaster } from "./toaster";

export class AppController implements AppActions {
    public readonly store = new Store<AppState>(createInitialState());
    private _catalog: Catalog | null = null;
    private _overrides: Overrides | null = null;
    private _search: CharacterSearch | null = null;
    private readonly _look: Look;
    private readonly _toaster = new Toaster(this.store);
    private readonly _pose: PoseMode;
    private readonly _loader: CharacterLoader;
    private readonly _sheets: ReferenceSheets;
    private readonly _local: LocalModels;
    private readonly _models = new ModelLibrary(this.store, this._toaster, () => this._publishCatalog());
    public readonly library: LibraryControls;

    /** Engine loading screen + overlay state (SPEC §12.5); main.ts gives it to Babylon. */
    public readonly loading: LoadingStatus;
    private readonly _loading: LoadingStatus;

    public constructor(private readonly _viewer: ViewerScene, isMobile: boolean) {
        this.loading = this._loading = new LoadingStatus(this.store);
        this._look = new Look(_viewer, this.store, isMobile);
        this._pose = new PoseMode(_viewer, this.store, isMobile);
        this._loader = new CharacterLoader(_viewer, this._loading, this._look, this.store, this._toaster,
            () => this._overrides, () => this._pose.attach(_viewer.model), (entry, onProgress) => this._models.open(entry, onProgress));
        this.library = new LibraryControls(_viewer, this._models, this._loader, this.store, this._toaster);
        this._sheets = new ReferenceSheets(_viewer, this.store, this._toaster, isMobile);
        this._local = new LocalModels(_viewer, this._loading, this._look, this.store, this._toaster, this._loader, isMobile,
            () => this._pose.attach(_viewer.model));
        _viewer.onDoubleTap(() => {
            if (!this._pose.tappedHandleRecently()) _viewer.resetCamera();
        });
        // Phones can drop the GPU context under memory pressure; say so instead of freezing (SPEC §3.6).
        const engine = _viewer.scene.getEngine();
        engine.onContextLostObservable.add(() => this._toaster.show("warning", "Graphics were reset by the device — restoring…"));
        engine.onContextRestoredObservable.add(() => this._toaster.show("info", "Graphics restored."));
        window.addEventListener("hashchange", () => { this._openFromHash(); });
        this._applyBackdrop(loadBackdrop());
    }

    // ── Boot ────────────────────────────────────────────────────────────────

    public async start(): Promise<void> {
        // Without a character link the visit starts on the start screen (open your own model);
        // the fan gallery lists load behind it. A link to a character loads that character.
        const linked = parseHash().character !== "";
        this.store.set({ startScreen: !linked });
        if (linked) {
            this._loading.displayLoadingUI();
            this._loading.setSubject(BRAND_NAME, "");
            this._loading.setProgress("Loading the fan gallery…", 10);
        }
        this._models.start();
        const [lists, overrides] = await Promise.all([
            fetchUpstreamLists(),
            fetchOverrides("./overrides.json")
        ]);
        for (const w of overrides.warnings) console.warn("[overrides]", w);
        const total = lists.games.reduce((n, g) => n + g.characters.length, 0);
        for (const w of total > 0 ? lists.warnings : []) this._toaster.show("warning", w);
        if (total > 0) {
            this._overrides = overrides;
            this._catalog = buildCatalog(lists, overrides);
        } else {
            // The fan gallery is hosted elsewhere; the site still works with your own models.
            this._toaster.show("warning", "The fan gallery could not be loaded right now. You can still open your own model.");
        }
        this._publishCatalog();
        // A library character's link needs the library's list first (SPEC §13).
        if (linked && isLibraryLink(parseHash().character)) await this._models.ready;
        this.store.set({ phase: "ready" });
        if (linked && !this._openFromHash()) {
            // A link to a character that no longer exists: go to the start screen instead.
            this._loading.hideLoadingUI();
            this.store.set({ startScreen: true });
            if (total > 0) this._toaster.show("info", "That character is not in the fan gallery. Open your own model or pick one from the gallery.");
            return;
        }
        if (linked && takeFirstVisitHint()) this._toaster.show("info", "Double click or double tap to reset the camera.");
    }

    /** Puts the gallery and the private library together: lists, search, tab extras. */
    private _publishCatalog(): void {
        const byGame = { ...(this._catalog?.byGame ?? createInitialState().byGame), ...this._models.characters() };
        this._search = new CharacterSearch(GAME_IDS.flatMap(g => byGame[g]));
        const extraByTab: Partial<Record<GameId, Character>> = {};
        for (const [tab, name] of Object.entries(EXTRA_BY_TAB)) {
            const c = this._catalog?.extras.find(e => e.base.name === name);
            if (c) extraByTab[tab as GameId] = c;
        }
        this.store.set({ byGame, extraByTab });
    }

    /** Loads the character the link names; returns false when the link names none we know. */
    private _openFromHash(): boolean {
        if (!this._search) return false;
        const route = parseHash();
        if (!route.character) return false;
        const found = this._search.findBySlug(route.character)
            ?? this._catalog?.extras.find(e => toSlug(e.base.name) === toSlug(route.character));
        if (!found) return false;
        let outfitIndex = 0;
        if (route.outfit) {
            const i = found.outfits.findIndex(o => toSlug(o.label) === toSlug(route.outfit));
            if (i >= 0) outfitIndex = i;
        }
        const cur = this.store.get().current;
        if (cur && cur.character.key === found.key && cur.outfitIndex === outfitIndex) return true;
        void this._loader.load(found, outfitIndex);
        return true;
    }

    // ── Pose mode (SPEC §6) ─────────────────────────────────────────────────

    public togglePoseMode(): void {
        this._pose.toggle().catch((err: unknown) => {
            console.error("Pose mode failed to start:", err);
            this._toaster.show("error", "Pose mode could not be started. Check your connection and try again.");
        });
    }

    public resetPose(): void {
        this._pose.reset();
    }

    // ── Reference sheet (SPEC §7) ───────────────────────────────────────────

    public closeSheet(): void {
        this._sheets.close();
    }

    public createSheet(mode: SheetMode): void {
        void this._sheets.create(mode);
    }

    public saveSheet(): void {
        this._sheets.save();
    }

    public setSheetDetails(patch: Partial<Omit<SheetDetails, "forKey">>): void {
        this._sheets.setDetails(patch);
    }

    public shareSheet(): void {
        void this._sheets.share();
    }

    // ── Local model (SPEC §8) ───────────────────────────────────────────────

    public openLocalFiles(files: readonly File[]): void {
        // Several zips at once can only mean "add these to my library" (SPEC §13).
        if (this.store.get().library.status === "on" && files.filter(isZip).length > 1) this.library.scan(files);
        else void this._local.openFiles(files);
    }

    /** The DataTransfer must be read before the event handler returns. */
    public openLocalDrop(dt: DataTransfer): void {
        filesFromDataTransfer(dt).then(files => this.openLocalFiles(files), (err: unknown) => {
            console.error("Drop failed:", err);
            this._toaster.show("error", "The dropped files could not be read. Use “Open model” instead.");
        });
    }

    public chooseLocalModel(path: string): void {
        this._local.choose(path);
    }

    public cancelLocalChoice(): void {
        this._local.cancelChoice();
    }

    // ── Camera pill (SPEC §12.4) ────────────────────────────────────────────

    public setCameraView(view: CameraView): void {
        this._viewer.views.turnTo(view);
    }

    public toggleOrtho(): void {
        const on = !this.store.get().ortho;
        this._viewer.views.setOrtho(on);
        this.store.set({ ortho: on });
    }

    // ── Light panel (SPEC §5) ───────────────────────────────────────────────

    // ── Inspector (SPEC §12.3) ──────────────────────────────────────────────

    public toggleInspector(tab: InspectorTab): void {
        this.setInspector(this.store.get().inspector === tab ? null : tab);
    }

    /** One panel at a time: opening a tab closes the catalog (they share the screen on phones). */
    public setInspector(tab: InspectorTab | null): void {
        this.store.set(tab ? { inspector: tab, panelOpen: false } : { inspector: null });
    }

    public setLightTweak(patch: Partial<RenderSettings>): void {
        this._look.setTweak(patch);
    }

    public setHighQuality(on: boolean): void {
        this._look.setHighQuality(on);
    }

    public resetLightTweaks(): void {
        this._look.reset();
    }

    public async copyLightFix(): Promise<string> {
        const cur = this.store.get().current;
        const { json, copied } = await this._look.copyFix(cur?.character.outfits[cur.outfitIndex]?.entry.directory ?? "");
        if (copied) this._toaster.show("info", "Fix copied. Paste it into public/overrides.json → models.");
        else this._toaster.show("warning", "Couldn't copy automatically — select the text in the panel and copy it.");
        return json;
    }

    // ── UI actions (AppActions) ─────────────────────────────────────────────

    public togglePanel(): void {
        this.store.set({ panelOpen: !this.store.get().panelOpen, inspector: null });
    }

    public closePanel(): void {
        this.store.set({ panelOpen: false });
    }

    public setTab(tab: CatalogTab): void {
        this.store.set({ tab });
    }

    public setRarity(rarity: RarityFilter): void {
        this.store.set({ rarity });
    }

    public clearFilters(): void {
        const s = this.store.get();
        const filters = s.tab === "All" ? s.filters : { ...s.filters, [s.tab]: [] };
        this.store.set({ search: "", rarity: "", filters });
    }

    public setSearch(q: string): void {
        this.store.set({ search: q });
    }

    public toggleFilter(tab: GameId, key: FilterEntry["key"], value: string): void {
        this.store.set({ filters: toggleFilterIn(this.store.get().filters, tab, key, value) });
    }

    public toggleSortAscending(): void {
        this.store.set({ sortAscending: !this.store.get().sortAscending });
    }

    public setSort(sortKey: SortKey, sortAscending: boolean): void {
        this.store.set({ sortKey, sortAscending });
    }

    public toggleSortKey(): void {
        this.store.set({ sortKey: this.store.get().sortKey === "id" ? "name" : "id" });
    }

    public visibleCharacters(): Character[] {
        const s = this.store.get();
        if (s.search.trim() && this._search) return this._search.search(s.search).filter(c => matchesRarity(c, s.rarity));
        return catalogList(s);
    }

    public selectCharacter(c: Character): void {
        this.store.set({ panelOpen: false });
        const cur = this.store.get().current;
        if (cur && cur.character.key === c.key) return; // same character: keep current outfit (upstream)
        void this._loader.load(c, 0);
    }

    public selectOutfit(index: number): void {
        const cur = this.store.get().current;
        if (!cur || cur.outfitIndex === index || this.store.get().isLoading) return;
        void this._loader.load(cur.character, index);
    }

    /**
     * Background tab (SPEC §12.3). "stage" = upstream charScreenMode (element sphere + particles,
     * dark Hoyo image behind); every other choice hides the sphere. Remembered on this device.
     */
    public setBackdrop(backdrop: Backdrop): void {
        this._applyBackdrop(backdrop);
        saveBackdrop(backdrop);
    }

    private _applyBackdrop(backdrop: Backdrop): void {
        const stage = backdrop === "stage";
        this._viewer.setStageVisible(stage);
        this._viewer.setBackdrop(stage ? "hoyo-dark" : backdrop);
        const dark = stage || backdrop === "hoyo-dark" || backdrop === "studio-dark";
        this.store.set({ backdrop, stageMode: stage, darkMode: dark });
    }

    public setTextureReportOpen(open: boolean): void {
        this.store.set({ textureReportOpen: open });
    }

    public dismissToast(id: number): void {
        this._toaster.dismiss(id);
    }
}
