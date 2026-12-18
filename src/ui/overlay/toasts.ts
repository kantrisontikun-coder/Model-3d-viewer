import { CircleX, Info, TriangleAlert, X } from "lucide";

import type { AppActions } from "../../app/actions";
import type { AppState } from "../../app/state";
import { clear, h } from "../kit/dom";
import { icon } from "../kit/icon";

const KIND = {
    info: { def: Info, color: "text-signal" },
    warning: { def: TriangleAlert, color: "text-warn" },
    error: { def: CircleX, color: "text-rar-npc" }
} as const;

/** Toasts sit just above the camera pill, where they never cover the name or the face. */
export function mountToasts(root: HTMLElement, app: AppActions): void {
    const box = h("div", {
        class: "absolute left-1/2 -translate-x-1/2 bottom-[72px] flex flex-col-reverse gap-2 w-[min(92vw,440px)] z-30",
        role: "status", "aria-live": "polite",
        style: "margin-bottom:env(safe-area-inset-bottom);"
    });
    root.append(box);
    let last: AppState["toasts"] | null = null;
    const render = (s: AppState): void => {
        if (s.toasts === last) return;
        last = s.toasts;
        clear(box);
        for (const t of s.toasts) {
            const k = KIND[t.kind];
            const row = h("div", { class: "glass pointer-events-auto rounded-panel pl-3 pr-1.5 py-1.5 text-[13px] text-ink flex items-center gap-2.5" },
                h("span", { class: k.color }, icon(k.def, 17)),
                h("div", { class: "flex-1 break-words py-1" }, t.message));
            if (t.action) {
                const action = t.action;
                row.append(h("button", {
                    type: "button", class: "focus-ring shrink-0 rounded-full px-2.5 py-1 font-semibold text-accent hover:bg-hover cursor-pointer",
                    onclick: () => { app.dismissToast(t.id); action.run(); }
                }, action.label));
            }
            row.append(h("button", {
                type: "button", class: "focus-ring shrink-0 grid place-items-center w-8 h-8 rounded-full text-ink-3 hover:text-ink hover:bg-hover cursor-pointer",
                "aria-label": "Dismiss", onclick: () => app.dismissToast(t.id)
            }, icon(X, 15)));
            box.append(row);
        }
    };
    render(app.store.get());
    app.store.subscribe(render);
}
