import type { AppActions } from "../app/actions";
import type { AppState } from "../app/state";
import { clear, h } from "./dom";

const KIND_CLASS = {
    info: "bg-neutral-800/95 text-white",
    warning: "bg-amber-400/95 text-black",
    error: "bg-red-700/95 text-white"
} as const;

export function mountToasts(root: HTMLElement, app: AppActions): void {
    const box = h("div", {
        class: "absolute left-1/2 -translate-x-1/2 top-16 flex flex-col gap-2 w-[min(92vw,480px)] z-30",
        role: "status",
        "aria-live": "polite"
    });
    root.append(box);
    let last: AppState["toasts"] | null = null;
    const render = (s: AppState): void => {
        if (s.toasts === last) return;
        last = s.toasts;
        clear(box);
        for (const t of s.toasts) {
            const row = h("div", { class: `pointer-events-auto rounded-xl shadow-lg px-3 py-2 text-sm flex items-start gap-2 ${KIND_CLASS[t.kind]}` },
                h("div", { class: "flex-1 break-words" }, t.message));
            if (t.action) {
                const action = t.action;
                row.append(h("button", {
                    class: "shrink-0 font-semibold underline",
                    onclick: () => { app.dismissToast(t.id); action.run(); }
                }, action.label));
            }
            row.append(h("button", { class: "shrink-0 opacity-70 hover:opacity-100", "aria-label": "Dismiss", onclick: () => app.dismissToast(t.id) }, "✕"));
            box.append(row);
        }
    };
    render(app.store.get());
    app.store.subscribe(render);
}
