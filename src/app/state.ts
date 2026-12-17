import type { RenderSettings } from "../shared/renderSettings";
import { CLASSIC_SETTINGS } from "../shared/renderSettings";
import type { Character, GameId, MissingTexture } from "../shared/types";

export interface FilterEntry {
    key: "rarity" | "element" | "weaponType";
    value: string;
}

export type SortKey = "id" | "name";

export interface Toast {
    id: number;
    kind: "info" | "warning" | "error";
    message: string;
    action?: { label: string; run: () => void };
}

export interface AppState {
    phase: "booting" | "ready" | "fatal";
    fatalMessage: string;
    byGame: Record<GameId, Character[]>;
    extraByTab: Partial<Record<GameId, Character>>;
    current: { character: Character; outfitIndex: number } | null;
    missingTextures: MissingTexture[];
    isLoading: boolean;
    darkMode: boolean;
    /** Upstream "charScreenMode": element stage sphere + particles shown. */
    stageMode: boolean;
    panelOpen: boolean;
    tab: GameId;
    filters: Record<GameId, FilterEntry[]>;
    sortKey: SortKey;
    sortAscending: boolean;
    search: string;
    textureReportOpen: boolean;
    toasts: Toast[];
    lightPanelOpen: boolean;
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
}

const emptyGames = <T>(make: () => T): Record<GameId, T> => ({
    Genshin: make(), HSR: make(), ZZZ: make(), WuWa: make(), HNA: make(), NTE: make()
});

/** Initial values follow upstream createInitialState (sceneState.ts:98-127). */
export function createInitialState(): AppState {
    return {
        phase: "booting",
        fatalMessage: "",
        byGame: emptyGames(() => []),
        extraByTab: {},
        current: null,
        missingTextures: [],
        isLoading: false,
        darkMode: true,
        stageMode: true,
        panelOpen: false,
        tab: "Genshin",
        filters: emptyGames(() => []),
        sortKey: "id",
        sortAscending: false,
        search: "",
        textureReportOpen: false,
        toasts: [],
        lightPanelOpen: false,
        light: { effective: { ...CLASSIC_SETTINGS }, defaults: { ...CLASSIC_SETTINGS }, hasTweaks: false },
        highQuality: false,
        autoQuality: false,
        renderScale: 1,
        outfitIcons: {},
        poseMode: false,
        canPose: false
    };
}
