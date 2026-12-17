import type { GameId } from "../shared/types";

/** Filter data moved to shared/ so the reference sheet can use the icons too. */
export { FILTERS } from "../shared/gameFilters";
export type { FilterButtonDef, GameFilters } from "../shared/gameFilters";

/** Text tabs (upstream CharacterPanel.tsx TAB_TEXT); WuWa/NTE are icon buttons in row 2. */
export const TEXT_TABS: { key: GameId; label: string; short: string }[] = [
    { key: "Genshin", label: "Genshin Impact", short: "Genshin" },
    { key: "HSR", label: "Honkai: Star Rail", short: "HSR" },
    { key: "ZZZ", label: "Zenless Zone Zero", short: "ZZZ" },
    { key: "HNA", label: "Honkai: Nexus Anima", short: "HNA" }
];

/** Non-clickable mascot tiles for tabs without an extra character (upstream getExtras). */
export const MASCOT_TILES: Partial<Record<GameId, { name: string; icon: string }>> = {
    HNA: { name: "Puddlipup", icon: "res/assets/HNA/Puddlipup.png" },
    NTE: { name: "Taygedo", icon: "res/assets/NTE/Taygedo.png" }
};
