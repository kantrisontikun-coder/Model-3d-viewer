import type { AppActions } from "../../app/actions";
import type { AppState } from "../../app/state";
import type { CameraView } from "../../shared/types";
import { h } from "../kit/dom";

const SEG = "focus-ring pointer-events-auto h-9 rounded-full px-3.5 text-[13px] font-medium text-ink-2 transition-colors "
    + "hover:text-ink hover:bg-hover cursor-pointer aria-pressed:text-accent aria-pressed:bg-accent-soft";

const WIDE = window.matchMedia("(min-width: 768px)");

/**
 * Camera pill, bottom centre (SPEC §12.4): Front · Side · Back turn the camera at the current
 * zoom; Ortho switches to a view without perspective. No reset button (D18: double tap resets).
 */
export function mountCameraPill(root: HTMLElement, app: AppActions): void {
    const view = (v: CameraView, label: string): HTMLButtonElement =>
        h("button", { type: "button", class: SEG, onclick: () => app.setCameraView(v), title: `${label} view` }, label);
    const ortho = h("button", {
        type: "button", class: SEG, "aria-pressed": "false", onclick: () => app.toggleOrtho(),
        title: "Orthographic view: no perspective, so proportions stay true"
    }, "Ortho");

    const pill = h("div", {
        class: "glass pointer-events-auto absolute left-1/2 bottom-4 -translate-x-1/2 transition-[left] duration-250 flex items-center gap-0.5 rounded-full p-1 select-none",
        role: "toolbar", "aria-label": "Camera",
        style: "margin-bottom:env(safe-area-inset-bottom);"
    }, view("front", "Front"), view("side", "Side"), view("back", "Back"),
    h("div", { class: "mx-1 h-5 w-px bg-line-strong", "aria-hidden": "true" }), ortho);
    root.append(pill);

    const render = (s: AppState): void => {
        ortho.setAttribute("aria-pressed", String(s.ortho));
        // Below 768 px the catalog and tool panels are bottom sheets that take the bottom of the screen.
        const sheetOpen = s.inspector !== null || s.panelOpen;
        pill.classList.toggle("hidden", !WIDE.matches && sheetOpen);
        // Desktop/tablet: the catalog drawer (left 12 px + 400 px) covers the left side, so centre
        // the pill in the space that is left.
        pill.style.left = s.panelOpen && WIDE.matches ? "calc(50% + 206px)" : "";
    };
    render(app.store.get());
    app.store.subscribe(render);
    WIDE.addEventListener("change", () => render(app.store.get()));
}
