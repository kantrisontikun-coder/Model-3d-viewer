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
        toasts: []
    };
}
