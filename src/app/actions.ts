import type { SheetMode } from "../shared/sheetModes";
import type { LibraryGameId } from "../shared/librarySetup";
import type { LibraryRow, SheetDetails } from "./state";
import type { RenderSettings } from "../shared/renderSettings";
import type { Backdrop, CameraView, Character, GameId } from "../shared/types";
import type { AppState, CatalogTab, FilterEntry, InspectorTab, RarityFilter, SortKey } from "./state";
import type { Store } from "./store";

/** Private model library (SPEC §13). */
export interface LibraryActions {
    openConnect(): void;
    closeConnect(): void;
    connect(key: string): void;
    disconnect(): void;
    /** Looks through picked files and opens the "add to library" review. */
    scan(files: readonly File[]): void;
    cancelReview(): void;
    add(game: LibraryGameId, rows: readonly LibraryRow[]): void;
    /** Stops adding; finished models stay. */
    stop(): void;
    /** Renames or removes the library model that is shown now. */
    renameCurrent(character: string, outfit: string): void;
    removeCurrent(): void;
}

/** Everything the UI may do. Implemented by the controller (AGENTS.md §2.2: ui → app). */
export interface AppActions {
    readonly store: Store<AppState>;
    readonly library: LibraryActions;
    togglePanel(): void;
    closePanel(): void;
    setTab(tab: CatalogTab): void;
    setRarity(rarity: RarityFilter): void;
    /** Clears search, rarity and the element/weapon filters of the current tab. */
    clearFilters(): void;
    setSearch(q: string): void;
    toggleFilter(tab: GameId, key: FilterEntry["key"], value: string): void;
    toggleSortAscending(): void;
    toggleSortKey(): void;
    setSort(key: SortKey, ascending: boolean): void;
    /** Characters to show in the catalog for the current tab/filters/search (extras included). */
    visibleCharacters(): Character[];
    selectCharacter(c: Character): void;
    selectOutfit(index: number): void;
    /** Background tab (SPEC §12.3): stage sphere, Hoyo images, studio colours or Cutout. */
    setBackdrop(b: Backdrop): void;
    setTextureReportOpen(open: boolean): void;
    dismissToast(id: number): void;
    /** Opens a tab of the inspector, or closes it when that tab is already open. */
    toggleInspector(tab: InspectorTab): void;
    setInspector(tab: InspectorTab | null): void;
    /** Device-only tweak; applied live and remembered on this device. */
    setLightTweak(patch: Partial<RenderSettings>): void;
    resetLightTweaks(): void;
    /** Copies the `overrides.json` entry for the current look; resolves to the JSON text. */
    copyLightFix(): Promise<string>;
    setHighQuality(on: boolean): void;
    togglePoseMode(): void;
    resetPose(): void;
    /** Closes the reference sheet preview. */
    closeSheet(): void;
    createSheet(mode: SheetMode): void;
    /** Reference-sheet title, notes, colours and watermark (Phase 6). */
    setSheetDetails(patch: Partial<Omit<SheetDetails, "forKey">>): void;
    saveSheet(): void;
    shareSheet(): void;
    /** Files from a picker: .zip, .bpmx, loose model files or a folder. */
    openLocalFiles(files: readonly File[]): void;
    /** Must be called synchronously from the drop event handler. */
    openLocalDrop(dt: DataTransfer): void;
    chooseLocalModel(path: string): void;
    cancelLocalChoice(): void;
    /** Camera pill (SPEC §12.4): turn to a fixed side at the current zoom. */
    setCameraView(view: CameraView): void;
    toggleOrtho(): void;
}
