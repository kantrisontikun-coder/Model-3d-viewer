import { Box } from "lucide";

import type { AppActions } from "../../app/actions";
import type { AppState } from "../../app/state";
import { optionRow, panelHeader } from "../kit/controls";
import { clear, h } from "../kit/dom";
import { icon } from "../kit/icon";
import { MODAL_BACKDROP, modalCard } from "../kit/modal";

/**
 * Local models (SPEC §8): page-wide drag & drop (desktop) and the chooser shown when the opened
 * files hold several models. The file pickers are in the inspector's Local tab.
 */
export function mountLocalDialogs(root: HTMLElement, app: AppActions): void {
    const backdrop = h("div", { class: MODAL_BACKDROP });
    backdrop.addEventListener("click", e => {
        if (e.target === backdrop) app.cancelLocalChoice();
    });
    root.append(backdrop);

    const dropHint = h("div", {
        class: "pointer-events-none fixed inset-3 z-50 grid place-items-center rounded-[24px] border-2 border-dashed border-accent bg-[rgb(15_17_23/0.6)] "
            + "text-[20px] font-semibold text-ink hidden"
    }, "Drop to open the model");
    root.append(dropHint);
    const hasFiles = (e: DragEvent): boolean => !!e.dataTransfer && [...e.dataTransfer.types].includes("Files");
    let depth = 0;
    window.addEventListener("dragenter", e => { if (hasFiles(e)) { depth++; dropHint.classList.remove("hidden"); } });
    window.addEventListener("dragleave", e => { if (hasFiles(e) && --depth <= 0) { depth = 0; dropHint.classList.add("hidden"); } });
    window.addEventListener("dragover", e => { if (hasFiles(e)) e.preventDefault(); });
    window.addEventListener("drop", e => {
        if (!hasFiles(e) || !e.dataTransfer) return;
        e.preventDefault();
        depth = 0;
        dropHint.classList.add("hidden");
        app.openLocalDrop(e.dataTransfer); // reads the items synchronously
    });

    document.addEventListener("keydown", e => {
        if (e.key === "Escape" && app.store.get().localChoice) app.cancelLocalChoice();
    });

    let shown = "";
    const render = (s: AppState): void => {
        const view = s.localChoice ? `choice:${s.localChoice.label}` : "";
        if (view === shown) return;
        shown = view;
        backdrop.classList.toggle("hidden", view === "");
        clear(backdrop);
        if (!s.localChoice) return;
        const c = s.localChoice;
        backdrop.append(modalCard("Choose a model", "max-w-sm max-h-[80dvh]",
            panelHeader("Choose a model", "Cancel", () => app.cancelLocalChoice()),
            h("p", { class: "break-all text-[13px] text-ink-2" }, `${c.label} contains ${c.paths.length} models.`),
            h("div", { class: "flex flex-col gap-2 overflow-y-auto" },
                ...c.paths.map(p => optionRow(p.slice(p.lastIndexOf("/") + 1), p, () => app.chooseLocalModel(p), icon(Box, 18))))));
    };
    render(app.store.get());
    app.store.subscribe(render);
}
