import { SearchX, X } from "lucide";

import type { AppActions } from "../../app/actions";
import type { AppState } from "../../app/state";
import { clear, h } from "../kit/dom";
import { icon } from "../kit/icon";
import { createCatalogControls } from "./catalogControls";
import { characterCard } from "./characterCard";

const WIDE = window.matchMedia("(min-width: 768px)");
const FINE = window.matchMedia("(pointer: fine)");

/**
 * Character catalog (SPEC §12.2). Desktop/tablet: 400 px drawer on the left that keeps the 3D view
 * visible. Phone: bottom sheet (about ¾ of the screen), closed with ✕, a tap above it, or a swipe
 * down on its top bar. Selecting a character closes it (AppController.selectCharacter).
 */
export function mountCatalog(root: HTMLElement, app: AppActions): void {
    const controls = createCatalogControls(app);
    const count = h("span", { class: "text-[13px] text-ink-3 tabular-nums" });
    const close = h("button", {
        type: "button", class: "focus-ring grid h-9 w-9 place-items-center rounded-full text-ink-2 hover:bg-hover hover:text-ink cursor-pointer",
        "aria-label": "Close fan gallery", onclick: () => app.closePanel()
    }, icon(X, 18));
    const handle = h("div", { class: "mx-auto mt-2 h-1 w-10 rounded-full bg-white/25 md:hidden", "aria-hidden": "true" });
    const header = h("div", { class: "touch-none select-none" }, handle,
        h("div", { class: "flex items-center gap-2 px-4 pb-3 pt-3" },
            h("h2", { class: "text-[16px] font-semibold text-ink" }, "Fan gallery"), count,
            h("div", { class: "flex-1" }), close));

    const grid = h("div", { class: "grid grid-cols-3 gap-2 min-[480px]:grid-cols-4 md:grid-cols-3" });
    const scroller = h("div", { class: "min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-4" }, grid);
    const libraryNote = h("span", {}, " Tabs with a lock come from your own private library.");
    const footer = h("p", { class: "border-t border-line px-4 py-2.5 text-[11px] leading-snug text-ink-3" },
        "Fan-made models of game characters, for fun only. Portraits and models load from phoshco.github.io; collection by ",
        h("a", { href: "https://github.com/Phoshco/model-viewer", target: "_blank", rel: "noopener", class: "focus-ring underline decoration-line-strong underline-offset-2 hover:text-ink-2" }, "Phoshco/model-viewer"),
        ".", libraryNote);

    const panel = h("section", {
        class: "glass-panel pointer-events-auto fixed z-30 flex flex-col overflow-hidden "
            + "inset-x-0 bottom-0 h-[78dvh] rounded-t-panel "
            + "md:inset-x-auto md:left-3 md:top-[68px] md:bottom-3 md:h-auto md:w-[400px] md:rounded-panel "
            + "transition-[transform,opacity,visibility] duration-250 ease-out",
        role: "dialog", "aria-label": "Fan gallery",
        style: "padding-bottom:env(safe-area-inset-bottom);"
    }, header, controls.el, scroller, footer);
    // Phone only: dim the view above the sheet; a tap there closes it.
    const backdrop = h("div", {
        class: "pointer-events-auto fixed inset-0 z-30 bg-black/35 transition-opacity duration-250 md:hidden",
        onclick: () => app.closePanel()
    });
    root.append(backdrop, panel);

    const setOpenClasses = (open: boolean): void => {
        panel.classList.toggle("invisible", !open);
        panel.classList.toggle("opacity-0", !open);
        panel.classList.toggle("translate-y-full", !open && !WIDE.matches);
        panel.classList.toggle("-translate-x-6", !open && WIDE.matches);
        backdrop.classList.toggle("hidden", !open);
    };

    // Swipe down on the sheet's top bar closes it (phone).
    let startY: number | null = null;
    header.addEventListener("pointerdown", e => {
        if (WIDE.matches || (e.target as Element).closest("button")) return;
        startY = e.clientY;
        header.setPointerCapture(e.pointerId);
        panel.style.transition = "none";
    });
    header.addEventListener("pointermove", e => {
        if (startY === null) return;
        panel.style.transform = `translateY(${Math.max(0, e.clientY - startY)}px)`;
    });
    const endSwipe = (e: PointerEvent): void => {
        if (startY === null) return;
        const dy = e.clientY - startY;
        startY = null;
        panel.style.transition = "";
        panel.style.transform = "";
        if (dy > 90) app.closePanel();
    };
    header.addEventListener("pointerup", endSwipe);
    header.addEventListener("pointercancel", endSwipe);

    let wasOpen = false;
    let lastGridKey = "";
    let lastByGame: AppState["byGame"] | null = null;
    const render = (s: AppState): void => {
        const open = s.panelOpen && s.phase === "ready";
        setOpenClasses(open);
        if (open && !wasOpen) {
            lastGridKey = "";
            // Keyboard/mouse users can type right away; on touch screens this would pop up the keyboard.
            if (FINE.matches) requestAnimationFrame(() => controls.el.querySelector("input")?.focus());
        }
        wasOpen = open;
        if (!open) return;
        controls.render(s);

        const cur = s.current?.character.key ?? "";
        const gridKey = JSON.stringify([s.tab, s.filters, s.rarity, s.sortKey, s.sortAscending, s.search, cur]);
        libraryNote.classList.toggle("hidden", s.library.status !== "on");
        // A new `byGame` = lists arrived or the private library changed.
        if (gridKey === lastGridKey && s.byGame === lastByGame) return;
        lastByGame = s.byGame;
        const tabChanged = !lastGridKey || JSON.parse(lastGridKey)[0] !== s.tab;
        lastGridKey = gridKey;

        const list = app.visibleCharacters();
        count.textContent = String(list.length);
        clear(grid);
        for (const c of list) grid.append(characterCard(c, c.key === cur, () => app.selectCharacter(c)));
        if (list.length === 0) {
            grid.append(h("div", { class: "col-span-full flex flex-col items-center gap-3 py-12 text-center text-[13px] text-ink-2" },
                h("span", { class: "text-ink-3" }, icon(SearchX, 28)),
                "No characters match these filters.",
                h("button", {
                    type: "button", class: "focus-ring rounded-full px-3.5 py-1.5 text-[13px] font-medium text-accent ring-1 ring-accent/40 hover:bg-accent-soft cursor-pointer",
                    onclick: () => app.clearFilters()
                }, "Clear filters")));
        }
        if (tabChanged) scroller.scrollTop = 0;
    };
    render(app.store.get());
    app.store.subscribe(render);
    WIDE.addEventListener("change", () => setOpenClasses(app.store.get().panelOpen));

    window.addEventListener("keydown", e => {
        if (e.key === "Escape" && app.store.get().panelOpen) app.closePanel();
    });
}
