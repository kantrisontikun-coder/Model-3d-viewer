import { Lock, Search, SlidersHorizontal, X } from "lucide";

import type { AppActions } from "../../app/actions";
import type { AppState, CatalogTab, RarityFilter, SortKey } from "../../app/state";
import type { FilterButtonDef } from "../../shared/gameFilters";
import { FILTERS } from "../../shared/gameFilters";
import { GAME_LABELS } from "../../shared/games";
import { isLibraryGame } from "../../shared/librarySetup";
import { upstreamRes } from "../../shared/upstream";
import { GAME_IDS } from "../../shared/types";
import { clear, h } from "../kit/dom";
import { icon } from "../kit/icon";

const CHIP = "focus-ring shrink-0 h-8 rounded-full px-3 text-[13px] font-medium text-ink-2 transition-colors cursor-pointer "
    + "hover:text-ink hover:bg-hover aria-pressed:bg-accent-soft aria-pressed:text-ink";

const SORTS: { value: string; label: string; key: SortKey; ascending: boolean }[] = [
    // Upstream semantics (app/panelList.ts): for names "ascending" is Z→A.
    { value: "new", label: "Newest first", key: "id", ascending: false },
    { value: "old", label: "Oldest first", key: "id", ascending: true },
    { value: "az", label: "Name A–Z", key: "name", ascending: false },
    { value: "za", label: "Name Z–A", key: "name", ascending: true }
];

/** "5★" or "S" per game (from the upstream filter labels), combined on the All pill (D22). */
function rarityLabel(tab: CatalogTab, value: "5" | "4"): string {
    if (tab === "All") return value === "5" ? "5★ / S" : "4★ / A";
    return FILTERS[tab].rarity.find(f => f.value === value)?.label ?? `${value}★`;
}

/**
 * Catalog controls (SPEC §12.2): game pills, search, sort, rarity quick filter and the
 * collapsible element/weapon filters. `render` rebuilds only the parts that depend on state.
 */
export function createCatalogControls(app: AppActions): { el: HTMLElement; render: (s: AppState) => void } {
    const pills = h("div", { class: "flex gap-1 overflow-x-auto no-scrollbar px-4 pb-3", role: "tablist", "aria-label": "Games" });

    const search = h("input", {
        type: "search", placeholder: "Search characters", "aria-label": "Search characters", autocomplete: "off", spellcheck: false,
        class: "min-w-0 flex-1 bg-transparent text-[14px] text-ink placeholder:text-ink-3 outline-none",
        oninput: (e: Event) => app.setSearch((e.currentTarget as HTMLInputElement).value)
    });
    const clearSearch = h("button", {
        type: "button", class: "focus-ring grid place-items-center w-7 h-7 rounded-full text-ink-3 hover:text-ink cursor-pointer hidden",
        "aria-label": "Clear search", onclick: () => { app.setSearch(""); search.focus(); }
    }, icon(X, 15));
    const searchBox = h("label", { class: "flex h-10 min-w-0 flex-1 items-center gap-2 rounded-full bg-white/[0.06] pl-3.5 pr-1.5 ring-1 ring-line focus-within:ring-signal" },
        h("span", { class: "text-ink-3" }, icon(Search, 16)), search, clearSearch);

    const sort = h("select", {
        "aria-label": "Sort order",
        class: "focus-ring h-10 shrink-0 cursor-pointer appearance-none rounded-full bg-white/[0.06] px-3.5 text-[13px] text-ink-2 ring-1 ring-line hover:text-ink",
        onchange: (e: Event) => {
            const o = SORTS.find(x => x.value === (e.currentTarget as HTMLSelectElement).value);
            if (o) app.setSort(o.key, o.ascending);
        }
    }, ...SORTS.map(o => h("option", { value: o.value, class: "bg-[#14161d]" }, o.label)));

    const rarityRow = h("div", { class: "flex items-center gap-1 overflow-x-auto no-scrollbar", role: "group", "aria-label": "Rarity" });
    let filtersOpen = false;
    const filterCount = h("span", { class: "rounded-full bg-accent px-1.5 text-[10px] font-semibold text-[#0f1117] hidden" });
    const filtersBtn = h("button", {
        type: "button", class: CHIP + " ml-auto flex items-center gap-1.5", "aria-expanded": "false",
        onclick: () => { filtersOpen = !filtersOpen; lastKey = ""; render(app.store.get()); }
    }, icon(SlidersHorizontal, 15), "Filters", filterCount);
    const filterPanel = h("div", { class: "flex flex-col gap-2 px-4 pb-3 hidden" });

    const el = h("div", { class: "flex flex-col" },
        pills,
        h("div", { class: "flex gap-2 px-4 pb-3" }, searchBox, sort),
        h("div", { class: "flex items-center gap-1 px-4 pb-3" }, rarityRow, filtersBtn),
        filterPanel);

    const iconFilter = (s: AppState, tab: CatalogTab, f: FilterButtonDef): HTMLElement => {
        if (tab === "All") return h("span");
        const on = s.filters[tab].some(e => e.key === f.key && e.value === f.value);
        return h("button", {
            type: "button", title: f.label, "aria-label": f.label, "aria-pressed": on ? "true" : "false",
            class: "focus-ring grid h-9 w-9 shrink-0 place-items-center rounded-lg ring-1 ring-transparent transition-colors cursor-pointer "
                + "hover:bg-hover aria-pressed:bg-accent-soft aria-pressed:ring-accent",
            onclick: () => app.toggleFilter(tab, f.key, f.value)
        }, h("img", { src: upstreamRes(f.icon), alt: "", class: "h-7 w-7 object-contain", draggable: "false" }));
    };

    let lastKey = "";
    const render = (s: AppState): void => {
        if (search.value !== s.search) search.value = s.search;
        clearSearch.classList.toggle("hidden", !s.search);
        const key = JSON.stringify([s.tab, s.filters, s.rarity, s.sortKey, s.sortAscending, GAME_IDS.map(g => s.byGame[g].length), filtersOpen]);
        if (key === lastKey) return;
        lastKey = key;
        const tab = s.tab;

        clear(pills);
        const tabs: CatalogTab[] = ["All", ...GAME_IDS.filter(g => s.byGame[g].length > 0)];
        for (const t of tabs) {
            pills.append(h("button", {
                type: "button", role: "tab", class: CHIP + " inline-flex items-center gap-1.5", "aria-selected": String(t === tab), "aria-pressed": String(t === tab),
                title: t === "All" ? "All games" : GAME_LABELS[t].full + (isLibraryGame(t) ? " (your private library)" : ""),
                onclick: () => app.setTab(t)
            }, isLibraryGame(t) ? icon(Lock, 12) : null, t === "All" ? "All" : GAME_LABELS[t].short));
        }

        sort.value = SORTS.find(o => o.key === s.sortKey && o.ascending === s.sortAscending)?.value ?? "new";

        clear(rarityRow);
        rarityRow.classList.toggle("hidden", isLibraryGame(tab)); // downloads carry no rarity
        const options: [RarityFilter, string][] = [["", "Any"], ["5", rarityLabel(tab, "5")], ["4", rarityLabel(tab, "4")], ["6", "NPC"]];
        for (const [value, label] of options) {
            rarityRow.append(h("button", {
                type: "button", class: CHIP, "aria-pressed": String(s.rarity === value),
                title: value === "6" ? "Bosses and story characters you can't play" : undefined,
                onclick: () => app.setRarity(s.rarity === value ? "" : value)
            }, label));
        }

        // Element/weapon filters exist per game only (D22).
        const defs = tab === "All" ? null : FILTERS[tab];
        const hasFilters = !!defs && (defs.element.length + defs.weapon.length) > 0;
        filtersBtn.classList.toggle("hidden", !hasFilters);
        const active = tab === "All" ? 0 : s.filters[tab].length;
        filterCount.textContent = String(active);
        filterCount.classList.toggle("hidden", active === 0);
        filtersBtn.setAttribute("aria-expanded", String(filtersOpen && hasFilters));
        filterPanel.classList.toggle("hidden", !(filtersOpen && hasFilters));
        clear(filterPanel);
        if (defs && hasFilters) {
            for (const [name, list] of [["Element", defs.element], ["Weapon", defs.weapon]] as const) {
                if (!list.length) continue;
                filterPanel.append(h("div", { class: "flex flex-wrap gap-1", role: "group", "aria-label": name }, ...list.map(f => iconFilter(s, tab, f))));
            }
        }
    };
    return { el, render };
}
