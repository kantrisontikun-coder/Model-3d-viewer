import { FolderOpen, LayoutGrid, TriangleAlert } from "lucide";

import type { AppActions } from "../../app/actions";
import type { AppState } from "../../app/state";
import { GAME_LABELS } from "../../shared/games";
import { roundButton } from "../kit/controls";
import { h } from "../kit/dom";
import { icon } from "../kit/icon";
import { mountInfoPopover } from "./infoPopover";
import { mountOutfitPills } from "./outfitPills";

/** Phones put the outfit pills on their own row under the name (SPEC §12.1). */
const WIDE = window.matchMedia("(min-width: 768px)");

/**
 * Top HUD (SPEC §12.1). Left: catalog button, name + game badge + texture warning, outfit pills.
 * Right: open a local model, Info popover. DOM order = keyboard Tab order.
 */
export function mountTopHud(root: HTMLElement, app: AppActions): void {
    const catalog = roundButton(LayoutGrid, "Fan gallery", () => app.togglePanel());
    catalog.setAttribute("aria-haspopup", "dialog");

    const name = h("span", { class: "truncate text-[15px] font-semibold tracking-[-0.01em] text-ink" });
    const badge = h("span", { class: "shrink-0 rounded-full border border-line-strong px-2 py-px text-[11px] font-medium text-ink-2" });
    const warning = h("button", {
        type: "button",
        class: "focus-ring pointer-events-auto shrink-0 flex items-center gap-1 rounded-full bg-warn/15 px-2 py-0.5 text-[12px] font-medium text-warn hover:bg-warn/25 cursor-pointer hidden",
        title: "Show missing textures",
        onclick: () => app.setTextureReportOpen(true)
    });
    const nameBox = h("div", { class: "glass pointer-events-auto flex h-11 min-w-0 items-center gap-2 rounded-full pl-4 pr-3" }, name, badge, warning);

    const pills = mountOutfitPills(app);
    const left = h("div", { class: "flex min-w-0 items-center gap-2" }, catalog, nameBox);
    const pillRow = h("div", { class: "col-span-2 min-w-0" });

    const open = h("button", {
        type: "button",
        class: "glass focus-ring pointer-events-auto flex h-11 items-center gap-2 rounded-full px-3 sm:px-4 text-[13px] font-medium text-accent hover:text-ink aria-pressed:ring-1 aria-pressed:ring-accent transition-colors cursor-pointer",
        title: "Open a model from this device (.zip, .bpmx or .vrm)", "aria-label": "Open model",
        onclick: () => app.toggleInspector("local")
    }, icon(FolderOpen, 18), h("span", { class: "hidden sm:inline" }, "Open model"));
    const right = h("div", { class: "flex items-center gap-2" }, open, mountInfoPopover());

    const hud = h("div", {
        class: "pointer-events-none absolute z-20 inset-x-3 top-3 grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-2 gap-y-2 select-none",
        style: "margin-top:env(safe-area-inset-top);"
    }, left, right, pillRow);
    root.append(hud);

    // Desktop: pills continue the name row; phone: their own row below.
    const placePills = (): void => {
        if (WIDE.matches) left.append(pills);
        else pillRow.append(pills);
    };
    placePills();
    WIDE.addEventListener("change", placePills);

    let lastMissing = -1;
    const render = (s: AppState): void => {
        catalog.setAttribute("aria-expanded", String(s.panelOpen));
        open.setAttribute("aria-pressed", String(s.inspector === "local"));
        catalog.setAttribute("aria-pressed", String(s.panelOpen));
        const cur = s.current;
        name.textContent = cur ? cur.character.base.name : s.phase === "booting" ? "Loading…" : "";
        nameBox.classList.toggle("invisible", !cur && (s.phase !== "booting" || s.startScreen));
        const game = cur?.character.game;
        if (game === "Local") {
            badge.textContent = "Local file";
            badge.title = "Opened from this device";
        } else if (game && game !== "Extra") {
            badge.textContent = GAME_LABELS[game].short;
            badge.title = GAME_LABELS[game].full;
        }
        badge.classList.toggle("hidden", !game || game === "Extra");
        badge.classList.toggle("text-signal", game === "Local");

        const n = s.missingTextures.length;
        if (n === lastMissing) return;
        lastMissing = n;
        warning.classList.toggle("hidden", n === 0);
        warning.replaceChildren(icon(TriangleAlert, 13), `${n} missing`);
        warning.setAttribute("aria-label", `${n} texture${n === 1 ? "" : "s"} missing — show list`);
    };
    render(app.store.get());
    app.store.subscribe(render);
}
