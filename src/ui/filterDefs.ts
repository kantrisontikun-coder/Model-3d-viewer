import type { FilterEntry } from "../app/state";
import type { GameId } from "../shared/types";

/** Port of upstream ui/components/filters/filterDefs.ts (icons are upstream res/ paths). */
export interface FilterButtonDef {
    icon: string;
    key: FilterEntry["key"];
    value: string;
    label: string;
}

export interface GameFilters {
    rarity: FilterButtonDef[];
    element: FilterButtonDef[];
    weapon: FilterButtonDef[];
}

const f = (icon: string, key: FilterEntry["key"], value: string, label = value): FilterButtonDef => ({ icon: "res/assets/" + icon, key, value, label });

export const FILTERS: Record<GameId, GameFilters> = {
    Genshin: {
        rarity: [f("Genshin/rarity_4.png", "rarity", "4", "4★"), f("Genshin/rarity_5.png", "rarity", "5", "5★")],
        element: ["anemo", "geo", "electro", "dendro", "hydro", "pyro", "cryo"].map(e => f(`Genshin/element_${e}.png`, "element", e[0]!.toUpperCase() + e.slice(1))),
        weapon: [f("Genshin/Sword.png", "weaponType", "Sword"), f("Genshin/Catalyst.png", "weaponType", "Catalyst"), f("Genshin/Bow.png", "weaponType", "Bow"),
            f("Genshin/Claymore.png", "weaponType", "Claymore"), f("Genshin/Pole.png", "weaponType", "Polearm")]
    },
    HSR: {
        rarity: [f("HSR/rarity_4.png", "rarity", "4", "4★"), f("HSR/rarity_5.png", "rarity", "5", "5★")],
        element: ["fire", "ice", "imaginary", "lightning", "physical", "quantum", "wind"].map(e => f(`HSR/element_${e}.png`, "element", e[0]!.toUpperCase() + e.slice(1))),
        weapon: ["abundance", "destruction", "erudition", "harmony", "hunt", "nihility", "preservation", "remembrance", "elation"]
            .map(p => f(`HSR/path_the_${p}.png`, "weaponType", p[0]!.toUpperCase() + p.slice(1)))
    },
    ZZZ: {
        rarity: [f("ZZZ/Icon_AgentRank_A.png", "rarity", "4", "A"), f("ZZZ/Icon_AgentRank_S.png", "rarity", "5", "S")],
        element: ["Electric", "Ether", "Fire", "Ice", "Physical", "Wind", "Lumiflux"].map(e => f(`ZZZ/Icon_${e}.png`, "element", e)),
        weapon: ["Anomaly", "Attack", "Defense", "Stun", "Support", "Rupture", "Armorer"].map(w => f(`ZZZ/Icon_${w}.png`, "weaponType", w))
    },
    WuWa: {
        rarity: [f("WuWa/rarity_4.png", "rarity", "4", "4★"), f("WuWa/rarity_5.png", "rarity", "5", "5★")],
        element: ["Aero", "Spectro", "Electro", "Havoc", "Glacio", "Fusion"].map(e => f(`WuWa/${e}.png`, "element", e)),
        weapon: ["Sword", "Rectifier", "Pistols", "Gauntlets", "Broadblade"].map(w => f(`WuWa/${w}_Icon.png`, "weaponType", w))
    },
    HNA: {
        rarity: [f("HNA/rarity_4.png", "rarity", "4", "4★"), f("HNA/rarity_5.png", "rarity", "5", "5★")],
        element: [],
        weapon: []
    },
    NTE: {
        rarity: [f("NTE/rank-a.png", "rarity", "4", "A"), f("NTE/rank-s.png", "rarity", "5", "S")],
        element: ["anima", "chaos", "cosmos", "incantation", "lakshana", "psyche"].map(e => f(`NTE/${e}.png`, "element", e[0]!.toUpperCase() + e.slice(1))),
        weapon: ["Synthesis", "Gas", "Liquid", "Plasma", "Solid"].map(w => f(`NTE/arc_${w}.png`, "weaponType", w))
    }
};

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
