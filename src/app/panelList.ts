import type { Character, GameId } from "../shared/types";
import { GAME_IDS } from "../shared/types";
import type { AppState, FilterEntry, RarityFilter, SortKey } from "./state";

/**
 * Filtering + sorting exactly like upstream (sceneBuilder.utils.ts:32-61):
 * filters use substring matching; for numbers ascending = small→large, for strings the
 * comparison is inverted (ascending=false gives A→Z). Default: id, descending (newest first).
 */
export function visibleCharacters(list: readonly Character[], filters: readonly FilterEntry[], key: SortKey, ascending: boolean, rarity: RarityFilter = ""): Character[] {
    const filtered = list.filter(c => filters.every(f => String(c.base[f.key]).includes(f.value)) && matchesRarity(c, rarity));
    return filtered.slice().sort((a, b) => {
        if (key === "id") return ascending ? a.base.id - b.base.id : b.base.id - a.base.id;
        const sa = a.base.name;
        const sb = b.base.name;
        return ascending ? sb.localeCompare(sa) : sa.localeCompare(sb);
    });
}

/**
 * Catalog grid for the current tab (no search): filtered and sorted characters, then the extras
 * (Paimon, Pom-Pom…) that close their game's list as upstream; extras are hidden while filtering.
 */
export function catalogList(s: AppState): Character[] {
    if (s.tab === "All") {
        const all = GAME_IDS.flatMap(g => s.byGame[g]);
        const extras = s.rarity ? [] : GAME_IDS.flatMap(g => s.extraByTab[g] ?? []);
        return [...visibleCharacters(all, [], s.sortKey, s.sortAscending, s.rarity), ...extras];
    }
    const extra = s.rarity || s.filters[s.tab].length ? undefined : s.extraByTab[s.tab];
    return [...visibleCharacters(s.byGame[s.tab], s.filters[s.tab], s.sortKey, s.sortAscending, s.rarity), ...(extra ? [extra] : [])];
}

/** Quick rarity filter (D22): exact match on the upstream rarity number. */
export function matchesRarity(c: Character, rarity: RarityFilter): boolean {
    return rarity === "" || String(c.base.rarity) === rarity;
}

/** Upstream setFilter: one value per key, clicking the active value clears it (sceneBuilder.ts:2114-2138). */
export function toggleFilterIn(all: Readonly<Record<GameId, FilterEntry[]>>, tab: GameId, key: FilterEntry["key"], value: string): Record<GameId, FilterEntry[]> {
    const cur = all[tab].slice();
    const i = cur.findIndex(f => f.key === key);
    if (i === -1) cur.push({ key, value });
    else if (cur[i]?.value === value) cur.splice(i, 1);
    else cur[i] = { key, value };
    return { ...all, [tab]: cur };
}
