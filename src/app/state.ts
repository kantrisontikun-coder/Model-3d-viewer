import type { FilterKey } from "../shared/gameFilters";
import type { RenderSettings } from "../shared/renderSettings";
import { CLASSIC_SETTINGS } from "../shared/renderSettings";
import type { LibraryGameId } from "../shared/librarySetup";
import type { Backdrop, Character, GameId, MissingTexture } from "../shared/types";

export interface FilterEntry {
    key: FilterKey;
    value: string;
}

export type SortKey = "id" | "name";

/** Catalog pill: one game, or every game at once (SPEC §12.2). */
export type CatalogTab = GameId | "All";

/** Tabs of the inspector panel on the right (SPEC §12.3). */
export type InspectorTab = "pose" | "light" | "background" | "sheet" | "local";

/** Quick rarity filter: "" = all, "5" = 5★/S, "4" = 4★/A, "6" = NPC (upstream rarity 6, D22). */
export type RarityFilter = "" | "5" | "4" | "6";

export interface Toast {
    id: number;
    kind: "info" | "warning" | "error";
    message: string;
    action?: { label: string; run: () => void };
}

/** A finished reference sheet waiting in the preview dialog. */
export interface SheetResultInfo {
    url: string;
    fileName: string;
    width: number;
    height: number;
    canShare: boolean;
}

/**
 * Extra text on the reference sheet (Phase 6, D27). Title, notes and colours belong to one model
 * (`forKey` = its character key) and are dropped when another model is shown; the watermark is
 * the user's own mark and stays (stored on this device).
 */
export interface SheetDetails {
    forKey: string;
    /** Replaces the model name in the header; "" = the model name. */
    title: string;
    notes: string;
    /** Palette swatches, "#rrggbb". */
    colors: string[];
    /** Repeated faint text across the sheet; "" = none. */
    watermark: string;
}

/** One model found in the picked downloads, waiting to be confirmed (SPEC §13). */
export interface LibraryRow {
    /** "<archive id>:<n>" = the id it will have in the library. */
    id: string;
    use: boolean;
    character: string;
    outfit: string;
    /** Name of the picked file it came from. */
    source: string;
    isCharacter: boolean;
}

/** Private model library (SPEC §13). */
export interface LibraryState {
    status: "off" | "connecting" | "on";
    /** Connected games and what they hold. */
    games: { game: LibraryGameId; models: number; bytes: number }[];
    connectOpen: boolean;
    /** Why the last connection attempt failed; "" = no problem. */
    error: string;
    review: { game: LibraryGameId; rows: LibraryRow[]; problems: { name: string; reason: string }[] } | null;
    /** Something is running: what, how far (0–100), and whether it can be stopped. */
    busy: { title: string; detail: string; percent: number; canStop: boolean } | null;
}

export interface AppState {
    phase: "booting" | "ready" | "fatal";
    /** The visit opened without a character link: show the start screen until a model is shown. */
    startScreen: boolean;
    fatalMessage: string;
    byGame: Record<GameId, Character[]>;
    extraByTab: Partial<Record<GameId, Character>>;
    current: { character: Character; outfitIndex: number } | null;
    missingTextures: MissingTexture[];
    isLoading: boolean;
    /** Background choice (SPEC §12.3), remembered on this device. */
    backdrop: Backdrop;
    /** Derived from `backdrop`: dark look (reference sheet theme). */
    darkMode: boolean;
    /** Derived from `backdrop`: element stage sphere + particles shown (upstream "charScreenMode"). */
    stageMode: boolean;
    panelOpen: boolean;
    tab: CatalogTab;
    rarity: RarityFilter;
    filters: Record<GameId, FilterEntry[]>;
    sortKey: SortKey;
    sortAscending: boolean;
    search: string;
    textureReportOpen: boolean;
    toasts: Toast[];
    /** Open inspector tab, or null when only the rail is shown. */
    inspector: InspectorTab | null;
    /** Effective look, the character's own look and whether this device has tweaks (SPEC §5). */
    light: { effective: RenderSettings; defaults: RenderSettings; hasTweaks: boolean };
    /** "High quality" switch (SPEC §3.6) and the current render resolution fraction. */
    highQuality: boolean;
    /** Automatic quality is running (phones/tablets without "High quality"). */
    autoQuality: boolean;
    renderScale: number;
    /** Saved outfit pictures for the current character, by `modelKey` (SPEC §4.3). */
    outfitIcons: Record<string, string>;
    /** 🕴 Pose mode (SPEC §6): on/off, and whether the current model can be posed. */
    poseMode: boolean;
    canPose: boolean;
    /** 🖼 Reference sheet (SPEC §7): capture progress, finished result. */
    sheet: { busy: boolean; done: number; total: number; result: SheetResultInfo | null };
    sheetDetails: SheetDetails;
    /** 📂 Several models in the opened files: the user picks one (SPEC §8). */
    localChoice: { label: string; paths: string[] } | null;
    library: LibraryState;
    /** Camera pill: orthographic view on (SPEC §12.4). */
    ortho: boolean;
    /** Loading overlay (SPEC §12.5): who is loading, progress 0–100, status text, ring colour. */
    loading: { visible: boolean; name: string; portrait: string; label: string; percent: number; accent: string };
}

const emptyGames = <T>(make: () => T): Record<GameId, T> => ({
    Genshin: make(), HSR: make(), ZZZ: make(), WuWa: make(), HNA: make(), NTE: make(), HI3: make(), Ananta: make()
});

/** Initial values follow upstream createInitialState (sceneState.ts:98-127). */
export function createInitialState(): AppState {
    return {
        phase: "booting",
        startScreen: false,
        fatalMessage: "",
        byGame: emptyGames(() => []),
        extraByTab: {},
        current: null,
        missingTextures: [],
        isLoading: false,
        backdrop: "stage",
        darkMode: true,
        stageMode: true,
        panelOpen: false,
        tab: "Genshin",
        rarity: "",
        filters: emptyGames(() => []),
        sortKey: "id",
        sortAscending: false,
        search: "",
        textureReportOpen: false,
        toasts: [],
        inspector: null,
        light: { effective: { ...CLASSIC_SETTINGS }, defaults: { ...CLASSIC_SETTINGS }, hasTweaks: false },
        highQuality: false,
        autoQuality: false,
        renderScale: 1,
        outfitIcons: {},
        poseMode: false,
        canPose: false,
        sheet: { busy: false, done: 0, total: 0, result: null },
        sheetDetails: { forKey: "", title: "", notes: "", colors: [], watermark: "" },
        localChoice: null,
        library: { status: "off", games: [], connectOpen: false, error: "", review: null, busy: null },
        ortho: false,
        loading: { visible: false, name: "", portrait: "", label: "", percent: 0, accent: "#ff8a5c" }
    };
}
