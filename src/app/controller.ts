import type { AssetContainer } from "@babylonjs/core/assetContainer";
import { MmdStandardMaterialBuilder } from "babylon-mmd/esm/Loader/mmdStandardMaterialBuilder";

import { buildCatalog, EXTRA_BY_TAB, gameOf, stageElementFor } from "../loaders/catalog";
import type { Catalog } from "../loaders/catalog";
import { loadModelContainer } from "../loaders/modelLoader";
import { fetchOverrides } from "../loaders/overrides";
import type { Overrides } from "../loaders/overrides";
import { fetchUpstreamLists } from "../loaders/upstreamLists";
import { ViewerMaterialBuilder } from "../loaders/viewerMaterialBuilder";
import { createCharacterMaterialCallback, stageMaterialCallback } from "../rendering/materials";
import type { LoadingScreen } from "../scene/loadingScreen";
import type { ViewerScene } from "../scene/viewerScene";
import type { RenderSettings } from "../shared/renderSettings";
import { toSlug } from "../shared/slug";
import type { Character, GameId } from "../shared/types";
import { GAME_IDS } from "../shared/types";
import { upstreamRes, upstreamUrl } from "../shared/upstream";
import type { AppActions } from "./actions";
import { toggleFilterIn, visibleCharacters } from "./panelList";
import { parseHash, writeHash } from "./router";
import { CharacterSearch } from "./search";
import { Look } from "./look";
import { refreshOutfitIcons } from "./outfitIcons";
import type { AppState, FilterEntry, Toast } from "./state";
import { Store } from "./store";
import { createInitialState } from "./state";

/** Default character when the link names none (owner decision D11). */
const DEFAULT_CHARACTER = "Hu Tao";

export class AppController implements AppActions {
    public readonly store = new Store<AppState>(createInitialState());
    private _catalog: Catalog | null = null;
    private _overrides: Overrides | null = null;
    private _search: CharacterSearch | null = null;
    private readonly _stageBuilder = new MmdStandardMaterialBuilder();
    private _stageElement: string | null = null;
    private readonly _look: Look;
    private _loadGeneration = 0;
    private _toastId = 0;

    public constructor(private readonly _viewer: ViewerScene, private readonly _loading: LoadingScreen, isMobile: boolean) {
        this._look = new Look(_viewer, this.store, isMobile);
        this._stageBuilder.afterBuildSingleMaterial = stageMaterialCallback;
        _viewer.onDoubleTap(() => _viewer.resetCamera());
        // Phones can drop the GPU context under memory pressure; say so instead of freezing (SPEC §3.6).
        const engine = _viewer.scene.getEngine();
        engine.onContextLostObservable.add(() => this._toast("warning", "Graphics were reset by the device — restoring…"));
        engine.onContextRestoredObservable.add(() => this._toast("info", "Graphics restored."));
        window.addEventListener("hashchange", () => this._openFromHash());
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
        for (const w of lists.warnings) this._toast("warning", w);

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
        void this._load(found, outfitIndex);
    }

    // ── Loading ─────────────────────────────────────────────────────────────

    private async _load(character: Character, outfitIndex: number): Promise<void> {
        const outfit = character.outfits[outfitIndex] ?? character.outfits[0];
        if (!outfit) return;
        const gen = ++this._loadGeneration;
        const entry = outfit.entry;
        const override = this._overrides?.models.get(entry.directory);
        const settings = this._look.preview(override?.render);
        const element = stageElementFor(character);

        this.store.set({ isLoading: true, tab: gameOf(character), stageMode: true });
        this._loading.displayLoadingUI();
        this._loading.setAccentColor(element);
        this._look.holdQuality();

        // Progress = average of the running steps (upstream updateLoadingText aggregate).
        const steps = new Map<string, number>();
        const progress = (step: string, label: string, pct: number): void => {
            steps.set(step, pct);
            const avg = [...steps.values()].reduce((a, b) => a + b, 0) / steps.size;
            this._loading.setProgress(label, Math.round(avg));
        };

        const builder = new ViewerMaterialBuilder();
        builder.prepare(override?.textureRewrite ?? []);
        builder.afterBuildSingleMaterial = createCharacterMaterialCallback(() => settings.alphaMode);

        const modelPromise = loadModelContainer({
            url: upstreamUrl(entry.directory + "/" + entry.pmx),
            scene: this._viewer.scene,
            materialBuilder: builder,
            buildSkeleton: entry.exception !== true,
            buildMorph: entry.exception !== true,
            onProgress: p => progress("model", "Loading model…", p)
        });
        progress("model", "Loading model…", 0);

        let stagePromise: Promise<AssetContainer | null> = Promise.resolve(null);
        if (element !== this._stageElement || !this._viewer.hasStage) {
            progress("stage", "Loading stage…", 0);
            stagePromise = loadModelContainer({
                url: upstreamRes(`res/stages/GenshinCharacterSphere/CharacterSphere_${element}V.pmx`),
                scene: this._viewer.scene,
                materialBuilder: this._stageBuilder,
                buildSkeleton: false,
                buildMorph: false,
                onProgress: p => progress("stage", "Loading stage…", p)
            }).catch((err: unknown) => {
                console.warn("Stage could not be loaded:", err);
                return null;
            });
        }

        const [modelResult, stage] = await Promise.all([
            modelPromise.then(c => ({ ok: true as const, c }), (err: unknown) => ({ ok: false as const, err })),
            stagePromise
        ]);

        if (gen !== this._loadGeneration) {
            // A newer selection started meanwhile: throw away what this one loaded.
            if (modelResult.ok) modelResult.c.dispose();
            stage?.dispose();
            return;
        }

        if (stage) {
            this._viewer.setStage(stage);
            this._stageElement = element;
        }
        this._viewer.setStageVisible(true);

        if (!modelResult.ok) {
            const reason = modelResult.err instanceof Error ? modelResult.err.message : String(modelResult.err);
            console.error("Model load failed:", modelResult.err);
            this.store.set({ isLoading: false });
            this._loading.hideLoadingUI();
            this._toast("error", `Couldn't load ${character.base.name}. ${reason}`, {
                label: "Retry",
                run: () => void this._load(character, outfitIndex)
            });
            return;
        }

        this._viewer.showModel(modelResult.c);
        this._look.useModelOverride(override?.render);
        this._look.holdQuality();

        const missing = [...builder.missingTextures];
        this.store.set({
            current: { character, outfitIndex },
            missingTextures: missing,
            isLoading: false,
            textureReportOpen: false
        });
        if (missing.length > 0) {
            console.warn(`[textures] ${character.base.name}: ${missing.length} missing`, missing);
        }
        writeHash(character.base.name, outfit.isDefault ? null : outfit.label);
        this._viewer.afterNextRender(() => this._loading.hideLoadingUI());
        void refreshOutfitIcons(this.store, this._viewer, character, entry, () => gen === this._loadGeneration);
    }

    // ── Light panel (SPEC §5) ───────────────────────────────────────────────

    public toggleLightPanel(): void {
        this.store.set({ lightPanelOpen: !this.store.get().lightPanelOpen, panelOpen: false });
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
        if (copied) this._toast("info", "Fix copied. Paste it into public/overrides.json → models.");
        else this._toast("warning", "Couldn't copy automatically — select the text in the panel and copy it.");
        return json;
    }

    // ── UI actions (AppActions) ─────────────────────────────────────────────

    public togglePanel(): void {
        this.store.set({ panelOpen: !this.store.get().panelOpen, lightPanelOpen: false });
    }

    public closePanel(): void {
        this.store.set({ panelOpen: false });
    }

    public setTab(tab: GameId): void {
        this.store.set({ tab });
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

    public toggleSortKey(): void {
        this.store.set({ sortKey: this.store.get().sortKey === "id" ? "name" : "id" });
    }

    public visibleCharacters(): Character[] {
        const s = this.store.get();
        if (s.search.trim() && this._search) return this._search.search(s.search);
        return visibleCharacters(s.byGame[s.tab], s.filters[s.tab], s.sortKey, s.sortAscending);
    }

    public selectCharacter(c: Character): void {
        this.store.set({ panelOpen: false });
        const cur = this.store.get().current;
        if (cur && cur.character.key === c.key) return; // same character: keep current outfit (upstream)
        void this._load(c, 0);
    }

    public selectOutfit(index: number): void {
        const cur = this.store.get().current;
        if (!cur || cur.outfitIndex === index || this.store.get().isLoading) return;
        void this._load(cur.character, index);
    }

    /** Disabled while the stage is shown, like upstream (Toolbar.tsx:33-43). */
    public toggleDarkMode(): void {
        const s = this.store.get();
        if (s.stageMode) return;
        this._viewer.setDarkMode(!s.darkMode);
        this.store.set({ darkMode: !s.darkMode });
    }

    /** Upstream toggleCharScreenMode (sceneBuilder.ts:1956-1968): turning the stage on forces dark mode. */
    public toggleStage(): void {
        const s = this.store.get();
        const on = !s.stageMode;
        this._viewer.setStageVisible(on);
        if (on && !s.darkMode) {
            this._viewer.setDarkMode(true);
            this.store.set({ darkMode: true });
        }
        this.store.set({ stageMode: on });
    }

    public setTextureReportOpen(open: boolean): void {
        this.store.set({ textureReportOpen: open });
    }

    public dismissToast(id: number): void {
        this.store.set({ toasts: this.store.get().toasts.filter(t => t.id !== id) });
    }

    private _toast(kind: Toast["kind"], message: string, action?: Toast["action"]): void {
        const toast: Toast = { id: ++this._toastId, kind, message };
        if (action) toast.action = action;
        this.store.set({ toasts: [...this.store.get().toasts, toast] });
        if (kind !== "error") setTimeout(() => this.dismissToast(toast.id), 8000);
    }
}
