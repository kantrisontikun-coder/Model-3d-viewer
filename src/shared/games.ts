import type { GameId } from "./types";

/** Display names of the games (HUD badge, catalog pills, reference sheet). */
export const GAME_LABELS: Record<GameId, { short: string; full: string }> = {
    Genshin: { short: "GI", full: "Genshin Impact" },
    HSR: { short: "HSR", full: "Honkai: Star Rail" },
    ZZZ: { short: "ZZZ", full: "Zenless Zone Zero" },
    WuWa: { short: "WuWa", full: "Wuthering Waves" },
    HNA: { short: "HNA", full: "Honkai: Nexus Anima" },
    NTE: { short: "NTE", full: "Neverness to Everness" },
    HI3: { short: "HI3", full: "Honkai Impact 3rd" },
    Ananta: { short: "Ananta", full: "Ananta" }
};
