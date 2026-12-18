import type { AppActions } from "../app/actions";
import type { AppState } from "../app/state";
import type { Character, GameId } from "../shared/types";
import { upstreamRes, upstreamUrl } from "../shared/upstream";
import { clear, h } from "./kit/dom";
import type { FilterButtonDef } from "./filterDefs";
import { FILTERS, MASCOT_TILES, TEXT_TABS } from "./filterDefs";

/** Rarity tile colours (upstream CharacterGrid.tsx:32-35). */
function tileColor(rarity: number): string {
    if (rarity === 5) return "rgb(146,109,69)";
    if (rarity === 6) return "rgb(192,79,85)";
    return "rgb(123,92,144)";
}

/**
 * Character panel, port of upstream CharacterPanel.tsx + CharacterGrid.tsx:
 * full-screen on phones, 720×920 card on larger screens; game tabs, sort, filters, search, grid.
 */
export function mountCharacterPanel(root: HTMLElement, app: AppActions): void {
    let dragged = false;
    const backdrop = h("div", {
        class: "pointer-events-auto fixed inset-0 z-20 flex items-stretch justify-center sm:items-center bg-black/40 hidden",
        onmousedown: () => { dragged = false; },
        onmousemove: () => { dragged = true; },
        onclick: (e: Event) => { if (e.target === backdrop && !dragged) app.closePanel(); dragged = false; }
    });
    const card = h("div", {
        class: "relative bg-[rgb(44,48,50)] text-white shadow-2xl flex flex-col overflow-hidden w-full h-full rounded-none border-0 "
            + "sm:w-[720px] sm:max-w-[95vw] sm:h-[920px] sm:max-h-[95vh] sm:rounded-2xl sm:border-2 sm:border-black",
        role: "dialog",
        "aria-modal": "true",
        "aria-label": "Characters",
        style: "padding-top:env(safe-area-inset-top);padding-bottom:env(safe-area-inset-bottom);"
    });
    backdrop.append(card);
    root.append(backdrop);

    const hoverName = h("div", { class: "hidden sm:block text-base text-white truncate select-none pr-2" });
    const mobileHover = h("div", { class: "sm:hidden text-sm text-white bg-[rgb(64,68,70)] px-3 py-1 truncate hidden" });
    const setHover = (n: string): void => {
        hoverName.textContent = n;
        mobileHover.textContent = n;
        mobileHover.classList.toggle("hidden", !n);
    };

    const closeBtn = h("button", {
        class: "absolute right-2 top-2 z-20 w-8 h-8 flex items-center justify-center rounded-full bg-black/40 hover:bg-black/60 text-white text-xl leading-none sm:hidden",
        "aria-label": "Close", title: "Close", onclick: () => app.closePanel()
    }, "✕");

    const tabBar = h("div", { class: "flex justify-center gap-1 sm:gap-2 p-2 sm:p-3 pr-12 sm:pr-3" });
    const row1 = h("div", { class: "flex flex-wrap sm:flex-nowrap items-center gap-2 px-2 sm:px-3 py-2 sm:py-0 sm:h-[50px] bg-[rgb(64,68,70)]" });
    const row2 = h("div", { class: "flex flex-wrap sm:flex-nowrap items-center gap-2 px-2 sm:px-3 py-2 sm:py-0 sm:h-[50px] bg-[rgb(64,68,70)] sm:rounded-b-xl" });

    const search = h("input", {
        type: "text", placeholder: "Find...", "aria-label": "Search characters",
        class: "bg-transparent outline-none text-white w-20 px-1 text-sm sm:text-base",
        oninput: (e: Event) => app.setSearch((e.currentTarget as HTMLInputElement).value)
    });
    const clearSearch = h("img", {
        src: upstreamRes("res/assets/clear.png"), alt: "Clear search", class: "w-5 h-5 sm:w-6 sm:h-6 cursor-pointer hidden",
        onclick: () => { search.value = ""; app.setSearch(""); }
    });
    const searchBox = h("div", { class: "flex items-center bg-[rgb(44,48,50)] rounded-2xl px-2 h-9 sm:h-10 shrink-0" },
        h("img", { src: upstreamRes("res/assets/search.png"), alt: "", class: "w-5 h-5 sm:w-6 sm:h-6" }), search, clearSearch);

    const grid = h("div", { class: "grid grid-cols-4 sm:grid-cols-5 gap-2" });
    const scroller = h("div", { class: "flex-1 overflow-y-auto overflow-x-hidden p-2 pb-6" }, grid);
    const gutter = h("div", { class: "h-3 sm:h-4 bg-[rgb(64,68,70)] border-t border-black/30 shrink-0" });
    card.append(closeBtn, tabBar, row1, row2, mobileHover, scroller, gutter);

    const filterBtn = (s: AppState, tab: GameId, f: FilterButtonDef): HTMLElement => {
        const active = s.filters[tab].some(e => e.key === f.key && e.value === f.value);
        return h("button", {
            class: `w-9 h-9 sm:w-10 sm:h-10 rounded shrink-0 ${active ? "bg-[rgb(44,48,50)]" : ""}`,
            title: f.label, "aria-label": f.label, "aria-pressed": active ? "true" : "false",
            onclick: () => app.toggleFilter(tab, f.key, f.value),
            onmouseenter: () => setHover(f.label), onmouseleave: () => setHover("")
        }, h("img", { src: upstreamRes(f.icon), alt: "", class: "w-full h-full object-contain" }));
    };

    const gameIconBtn = (s: AppState, tab: GameId, icon: string, label: string): HTMLElement => h("button", {
        class: `w-9 h-9 sm:w-10 sm:h-10 rounded shrink-0 ${s.tab === tab ? "bg-[rgb(44,48,50)]" : ""}`,
        title: label, "aria-label": label,
        onclick: () => app.setTab(tab),
        onmouseenter: () => setHover(label), onmouseleave: () => setHover("")
    }, h("img", { src: upstreamRes(icon), alt: "", class: "w-full h-full object-contain" }));

    const tile = (c: Character, clickable: boolean): HTMLElement => {
        const btn = h("button", {
            class: "relative rounded-lg overflow-hidden aspect-square",
            style: `background:${clickable && c.game !== "Extra" ? tileColor(c.base.rarity) : "rgb(64,68,70)"}`,
            title: c.base.name, "aria-label": c.base.name,
            onclick: () => { if (clickable) app.selectCharacter(c); },
            onmouseenter: () => setHover(c.base.name), onmouseleave: () => setHover("")
        }, h("img", { src: upstreamUrl(c.base.image), alt: "", loading: "lazy", class: "w-full h-full object-cover" }));
        if (c.outfits.length > 1) {
            btn.append(h("img", { src: upstreamRes("res/assets/skin_icon.png"), alt: "Has skins", class: "absolute top-1 right-1 w-5 h-5" }));
        }
        return btn;
    };

    let lastRowsKey = "";
    let lastGridKey = "";
    let lastTab: GameId | null = null;
    const render = (s: AppState): void => {
        backdrop.classList.toggle("hidden", !s.panelOpen);
        if (!s.panelOpen) { lastRowsKey = ""; lastGridKey = ""; return; }
        const tab = s.tab;
        const defs = FILTERS[tab];
        clearSearch.classList.toggle("hidden", !s.search);
        if (search.value !== s.search) search.value = s.search;

        // Rows are rebuilt only when tab/filters/sort change, never while typing (keeps input focus).
        const rowsKey = JSON.stringify([tab, s.filters[tab], s.sortKey, s.sortAscending, s.phase]);
        if (rowsKey !== lastRowsKey) {
            lastRowsKey = rowsKey;
            clear(tabBar);
            for (const t of TEXT_TABS) {
                if (s.byGame[t.key].length === 0) continue; // empty tabs are hidden (SPEC §4.2)
                tabBar.append(h("button", {
                    class: `text-xs sm:text-sm px-2 sm:px-3 py-2 rounded-xl flex-1 sm:flex-none sm:w-[170px] ${s.tab === t.key ? "bg-[rgb(64,68,70)]" : "bg-transparent"}`,
                    onclick: () => app.setTab(t.key)
                }, h("span", { class: "hidden sm:inline" }, t.label), h("span", { class: "sm:hidden" }, t.short)));
            }

            clear(row1);
            row1.append(
                h("button", { class: "w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center shrink-0", title: "Sort order", "aria-label": "Sort order", onclick: () => app.toggleSortAscending() },
                    h("img", { src: upstreamRes(s.sortAscending ? "res/assets/ascending.png" : "res/assets/descending.png"), alt: "", class: "w-7 h-7 sm:w-8 sm:h-8" })),
                h("button", { class: "text-xs sm:text-sm px-2 sm:px-3 py-1.5 sm:py-2 rounded-2xl bg-[rgb(44,48,50)] shrink-0", onclick: () => app.toggleSortKey() },
                    s.sortKey === "id" ? " Release " : " Name "),
                ...defs.rarity.map(f => filterBtn(s, tab, f)),
                h("div", { class: "hidden sm:block flex-1" }),
                hoverName,
                ...defs.element.map(f => filterBtn(s, tab, f))
            );

            // row2 keeps the same search box node; only the buttons around it are replaced.
            for (const el of [...row2.children]) if (el !== searchBox) el.remove();
            if (!searchBox.isConnected) row2.append(searchBox);
            if (s.byGame.NTE.length > 0) searchBox.before(gameIconBtn(s, "NTE", "res/assets/nte.png", "Neverness To Everness"));
            if (s.byGame.WuWa.length > 0) row2.prepend(gameIconBtn(s, "WuWa", "res/assets/tacet.png", "Wuthering Waves"));
            searchBox.after(h("div", { class: "hidden sm:block flex-1" }), ...defs.weapon.map(f => filterBtn(s, tab, f)));
        }

        const gridKey = rowsKey + "|" + s.search;
        if (gridKey === lastGridKey) return;
        lastGridKey = gridKey;
        const tabChanged = lastTab !== tab;
        lastTab = tab;

        clear(grid);
        for (const c of app.visibleCharacters()) grid.append(tile(c, true));
        if (!s.search.trim()) {
            const extra = s.extraByTab[tab];
            if (extra) {
                grid.append(tile(extra, true));
            } else {
                const mascot = MASCOT_TILES[tab];
                if (mascot) {
                    grid.append(h("div", { class: "relative rounded-lg overflow-hidden aspect-square bg-[rgb(64,68,70)]", title: mascot.name },
                        h("img", { src: upstreamRes(mascot.icon), alt: mascot.name, class: "w-full h-full object-cover" })));
                }
            }
        } else if (grid.childElementCount === 0) {
            grid.append(h("div", { class: "col-span-full text-center text-gray-300 py-8" }, "No characters found."));
        }
        if (tabChanged) scroller.scrollTop = 0;
    };
    render(app.store.get());
    app.store.subscribe(render);

    window.addEventListener("keydown", e => {
        if (e.key === "Escape" && app.store.get().panelOpen) app.closePanel();
    });
}
