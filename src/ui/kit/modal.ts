import { h } from "./dom";

/** Dimmed full-screen layer behind a dialog. */
export const MODAL_BACKDROP = "pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-black/55 p-3 hidden";

/** Glass dialog card (reference sheet, texture list, model chooser). */
export function modalCard(label: string, extraClass: string, ...children: (Node | null)[]): HTMLElement {
    return h("div", {
        class: `glass-panel flex w-full flex-col gap-3 rounded-panel p-4 text-ink ${extraClass}`,
        role: "dialog", "aria-modal": "true", "aria-label": label
    }, ...children);
}
