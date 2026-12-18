import type { AppActions } from "../app/actions";
import type { AppState } from "../app/state";
import { SHEET_MODES } from "../shared/sheetModes";
import { clear, h } from "./kit/dom";

const CARD = "bg-[rgb(44,48,50)] text-white rounded-2xl shadow-2xl w-full p-4 flex flex-col gap-3";
const BTN = "px-4 py-2 rounded-xl text-sm font-semibold";

/**
 * 🖼 Reference sheet dialogs (SPEC §7): layout chooser, progress while capturing, and a preview
 * with Save / Share (sharing must start from a tap, so it is a button here).
 */
export function mountSheetDialogs(root: HTMLElement, app: AppActions): void {
    const backdrop = h("div", { class: "pointer-events-auto fixed inset-0 z-40 bg-black/60 flex items-center justify-center p-3 hidden" });
    backdrop.addEventListener("click", e => {
        if (e.target === backdrop && !app.store.get().sheet.busy) app.closeSheet();
    });
    root.append(backdrop);
    document.addEventListener("keydown", e => {
        const s = app.store.get().sheet;
        if (e.key === "Escape" && !s.busy && (s.chooser || s.result)) app.closeSheet();
    });

    let shown = "";
    const render = (s: AppState): void => {
        const sh = s.sheet;
        const view = sh.busy ? `busy:${sh.done}/${sh.total}` : sh.result ? `result:${sh.result.url}` : sh.chooser ? "chooser" : "";
        if (view === shown) return;
        shown = view;
        backdrop.classList.toggle("hidden", view === "");
        clear(backdrop);
        if (sh.busy) {
            const pct = sh.total > 0 ? Math.round(sh.done / sh.total * 100) : 0;
            backdrop.append(h("div", { class: `${CARD} max-w-sm items-center text-center`, role: "status", "aria-live": "polite" },
                h("p", { class: "text-base font-semibold" }, "Creating reference sheet…"),
                h("div", { class: "w-full h-2 rounded-full bg-white/10 overflow-hidden" },
                    h("div", { class: "h-full bg-white transition-[width]", style: `width:${pct}%` })),
                h("p", { class: "text-xs text-gray-300" }, sh.total > 0 ? `View ${sh.done} of ${sh.total}` : "Preparing…")));
        } else if (sh.result) {
            const r = sh.result;
            backdrop.append(h("div", { class: `${CARD} max-w-3xl max-h-[92vh]`, role: "dialog", "aria-modal": "true", "aria-label": "Reference sheet" },
                h("div", { class: "flex items-center justify-between" },
                    h("h2", { class: "text-lg font-semibold" }, "Reference sheet"),
                    h("button", { class: "text-xl px-2", "aria-label": "Close", onclick: () => app.closeSheet() }, "✕")),
                h("img", { src: r.url, alt: "Reference sheet preview", class: "w-full min-h-0 flex-1 object-contain rounded-lg bg-black/30" }),
                h("p", { class: "text-xs text-gray-400 break-all" }, `${r.fileName} · ${r.width}×${r.height}`),
                h("div", { class: "flex gap-2 flex-wrap" },
                    r.canShare ? h("button", { class: `${BTN} bg-white text-black`, onclick: () => app.shareSheet() }, "Share / Save to Photos") : null,
                    h("button", { class: `${BTN} ${r.canShare ? "bg-white/10" : "bg-white text-black"}`, onclick: () => app.saveSheet() }, "Download PNG"),
                    h("button", { class: `${BTN} bg-white/10`, onclick: () => app.closeSheet() }, "Close"))));
        } else if (sh.chooser) {
            backdrop.append(h("div", { class: `${CARD} max-w-sm`, role: "dialog", "aria-modal": "true", "aria-label": "Reference sheet layout" },
                h("div", { class: "flex items-center justify-between" },
                    h("h2", { class: "text-lg font-semibold" }, "Reference sheet"),
                    h("button", { class: "text-xl px-2", "aria-label": "Close", onclick: () => app.closeSheet() }, "✕")),
                h("p", { class: "text-sm text-gray-300" }, "One labelled PNG of the current pose."),
                ...SHEET_MODES.map(m => h("button", {
                    class: "text-left px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 flex flex-col",
                    onclick: () => app.createSheet(m.mode)
                }, h("span", { class: "font-semibold" }, m.label), h("span", { class: "text-xs text-gray-300" }, m.hint)))));
        }
    };
    render(app.store.get());
    app.store.subscribe(render);
}
