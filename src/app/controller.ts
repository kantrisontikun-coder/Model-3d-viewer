import { buildCatalog, EXTRA_BY_TAB } from "../loaders/catalog";
import type { Catalog } from "../loaders/catalog";
import { fetchOverrides } from "../loaders/overrides";
import type { Overrides } from "../loaders/overrides";
import { fetchUpstreamLists } from "../loaders/upstreamLists";
import type { LoadingScreen } from "../scene/loadingScreen";
import type { ViewerScene } from "../scene/viewerScene";
import type { SheetMode } from "../shared/sheetModes";
import type { RenderSettings } from "../shared/renderSettings";
import { toSlug } from "../shared/slug";
import type { Backdrop, CameraView, Character, GameId } from "../shared/types";
import { GAME_IDS } from "../shared/types";
import type { AppActions } from "./actions";
import { CharacterLoader } from "./characterLoader";
import { matchesRarity, toggleFilterIn, visibleCharacters } from "./panelList";
import { parseHash } from "./router";
import { CharacterSearch } from "./search";
import { LocalModels } from "./localModels";
import { Look } from "./look";
import { PoseMode } from "./poseMode";
import { loadBackdrop, saveBackdrop, takeFirstVisitHint } from "./settings";
import { ReferenceSheets } from "./referenceSheets";
import type { AppState, CatalogTab, FilterEntry, InspectorTab, RarityFilter, SortKey } from "./state";
import { Store } from "./store";
import { createInitialState } from "./state";
import { Toaster } from "./toaster";

/** Default character when the link names none (owner decision D11). */
const DEFAULT_CHARACTER = "Hu Tao";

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

    public constructor(private readonly _viewer: ViewerScene, private readonly _loading: LoadingScreen, isMobile: boolean) {
        this._look = new Look(_viewer, this.store, isMobile);
        this._pose = new PoseMode(_viewer, this.store, isMobile);
        this._loader = new CharacterLoader(_viewer, _loading, this._look, this.store, this._toaster,
            () => this._overrides, () => this._pose.attach(_viewer.model));
        this._sheets = new ReferenceSheets(_viewer, this.store, this._toaster, isMobile);
        this._local = new LocalModels(_viewer, _loading, this._look, this.store, this._toaster, this._loader, isMobile,
            () => this._pose.attach(_viewer.model));
        _viewer.onDoubleTap(() => {
            if (!this._pose.tappedHandleRecently()) _viewer.resetCamera();
        });
        // Phones can drop the GPU context under memory pressure; say so instead of freezing (SPEC §3.6).
        const engine = _viewer.scene.getEngine();
        engine.onContextLostObservable.add(() => this._toaster.show("warning", "Graphics were reset by the device — restoring…"));
        engine.onContextRestoredObservable.add(() => this._toaster.show("info", "Graphics restored."));
        window.addEventListener("hashchange", () => this._openFromHash());
        this._applyBackdrop(loadBackdrop());
    }

    // ── Boot ────────────────────────────────────────────────────────────────

    public async start(): Promise<void> {
        this._loading.displayLoadingUI();
        this._loading.setProgress("Loading character lists…", 10);
        const [lists, overrides] = await Promise.all([
            fetchUpstreamLists(),
            fetchOverrides("./overrides.json")
        ]);
        for (const w of overrides.warnings) console.warn("[overrides]", w);
        const total = lists.games.reduce((n, g) => n + g.characters.length, 0);
        if (total === 0) {
            this._loading.hideLoadingUI();
            this.store.set({
                phase: "fatal",
                fatalMessage: "Character data could not be loaded from phoshco.github.io. Check your connection or try again later."
            });
            return;
        }
        for (const w of lists.warnings) this._toaster.show("warning", w);

        this._overrides = overrides;
        this._catalog = buildCatalog(lists, overrides);
        const playable = GAME_IDS.flatMap(g => this._catalog?.byGame[g] ?? []);
        this._search = new CharacterSearch(playable);

        const extraByTab: Partial<Record<GameId, Character>> = {};
        for (const [tab, name] of Object.entries(EXTRA_BY_TAB)) {
            const c = this._catalog.extras.find(e => e.base.name === name);
            if (c) extraByTab[tab as GameId] = c;
        }
        this.store.set({ phase: "ready", byGame: this._catalog.byGame, extraByTab });
        this._openFromHash();
        if (takeFirstVisitHint()) this._toaster.show("info", "Double click or double tap to reset the camera.");
    }

    private _openFromHash(): void {
        if (!this._search || !this._catalog) return;
        const route = parseHash();
        const found = (route.character && (this._search.findBySlug(route.character)
            ?? this._catalog.extras.find(e => toSlug(e.base.name) === toSlug(route.character))))
            || this._search.findBySlug(DEFAULT_CHARACTER)
            || this._catalog.all[0];
        if (!found) return;
        let outfitIndex = 0;
        if (route.outfit) {
            const i = found.outfits.findIndex(o => toSlug(o.label) === toSlug(route.outfit));
            if (i >= 0) outfitIndex = i;
        }
        const cur = this.store.get().current;
        if (cur && cur.character.key === found.key && cur.outfitIndex === outfitIndex) return;
        void this._loader.load(found, outfitIndex);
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

    public shareSheet(): void {
        void this._sheets.share();
    }

    // ── Local model (SPEC §8) ───────────────────────────────────────────────

    public openLocalFiles(files: readonly File[]): void {
        void this._local.openFiles(files);
    }

    public openLocalDrop(dt: DataTransfer): void {
        this._local.openDrop(dt);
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
        // Extras (Paimon, Pom-Pom…) close their game's list, as upstream; hidden while a rarity filter is on.
        if (s.tab === "All") {
            const all = GAME_IDS.flatMap(g => s.byGame[g]);
            const extras = s.rarity ? [] : GAME_IDS.flatMap(g => s.extraByTab[g] ?? []);
            return [...visibleCharacters(all, [], s.sortKey, s.sortAscending, s.rarity), ...extras];
        }
        const extra = s.rarity || s.filters[s.tab].length ? undefined : s.extraByTab[s.tab];
        return [...visibleCharacters(s.byGame[s.tab], s.filters[s.tab], s.sortKey, s.sortAscending, s.rarity), ...(extra ? [extra] : [])];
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
