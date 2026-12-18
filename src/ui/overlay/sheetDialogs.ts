import { Download, Share } from "lucide";

import type { AppActions } from "../../app/actions";
import type { AppState } from "../../app/state";
import { panelHeader, PRIMARY_BTN, SECONDARY_BTN } from "../kit/controls";
import { clear, h } from "../kit/dom";
import { icon } from "../kit/icon";
import { MODAL_BACKDROP, modalCard } from "../kit/modal";

/** Checkerboard behind a transparent preview, so the user sees that it is transparent. */
const CHECKER = "background:repeating-conic-gradient(#b4b7be 0% 25%, #cfd1d6 0% 50%) 0 0 / 16px 16px;";

/**
 * Reference sheet progress and preview (SPEC §7). The layout is picked in the inspector's
 * Reference sheet tab; sharing must start from a tap, so Share is a button here.
 */
export function mountSheetDialogs(root: HTMLElement, app: AppActions): void {
    const backdrop = h("div", { class: MODAL_BACKDROP });
    backdrop.addEventListener("click", e => {
        if (e.target === backdrop && !app.store.get().sheet.busy) app.closeSheet();
    });
    root.append(backdrop);
    document.addEventListener("keydown", e => {
        const s = app.store.get().sheet;
        if (e.key === "Escape" && !s.busy && s.result) app.closeSheet();
    });

    let shown = "";
    const render = (s: AppState): void => {
        const sh = s.sheet;
        const view = sh.busy ? `busy:${sh.done}/${sh.total}` : sh.result ? `result:${sh.result.url}` : "";
        if (view === shown) return;
        shown = view;
        backdrop.classList.toggle("hidden", view === "");
        clear(backdrop);
        if (sh.busy) {
            const pct = sh.total > 0 ? Math.round(sh.done / sh.total * 100) : 0;
            const card = modalCard("Creating reference sheet", "max-w-sm items-center text-center",
                h("p", { class: "text-[15px] font-semibold" }, "Creating reference sheet…"),
                h("div", { class: "h-1.5 w-full overflow-hidden rounded-full bg-white/10" },
                    h("div", { class: "h-full rounded-full bg-accent transition-[width]", style: `width:${pct}%` })),
                h("p", { class: "text-[12px] tabular-nums text-ink-3" }, sh.total > 0 ? `View ${sh.done} of ${sh.total}` : "Preparing…"));
            card.setAttribute("role", "status");
            card.setAttribute("aria-live", "polite");
            backdrop.append(card);
        } else if (sh.result) {
            const r = sh.result;
            const transparent = s.backdrop === "cutout";
            backdrop.append(modalCard("Reference sheet", "max-w-3xl max-h-[92dvh]",
                panelHeader("Reference sheet", "Close preview", () => app.closeSheet()),
                h("img", {
                    src: r.url, alt: "Reference sheet preview",
                    class: "min-h-0 w-full flex-1 rounded-lg object-contain bg-black/30",
                    style: transparent ? CHECKER : ""
                }),
                h("p", { class: "break-all text-[12px] text-ink-3" }, `${r.fileName}, ${r.width} × ${r.height} px${transparent ? ", transparent background" : ""}`),
                h("div", { class: "flex flex-wrap gap-2" },
                    r.canShare ? h("button", { type: "button", class: PRIMARY_BTN, onclick: () => app.shareSheet() }, icon(Share, 16), "Share or save to Photos") : null,
                    h("button", { type: "button", class: r.canShare ? SECONDARY_BTN : PRIMARY_BTN, onclick: () => app.saveSheet() }, icon(Download, 16), "Download PNG"))));
        }
    };
    render(app.store.get());
    app.store.subscribe(render);
}
