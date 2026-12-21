import { Hand, Info, Move, MousePointerClick, ZoomIn } from "lucide";

import type { IconDef } from "../kit/icon";
import { icon } from "../kit/icon";
import { ROUND_BTN } from "../kit/controls";
import { h } from "../kit/dom";

const link = (href: string, text: string): HTMLAnchorElement =>
    h("a", { href, target: "_blank", rel: "noopener", class: "focus-ring text-ink underline decoration-line-strong underline-offset-2 hover:decoration-ink" }, text);

const row = (def: IconDef, gesture: string, effect: string): HTMLElement =>
    h("li", { class: "flex items-start gap-3" },
        h("span", { class: "mt-0.5 text-ink-3" }, icon(def, 16)),
        h("span", { class: "flex flex-col" },
            h("span", { class: "text-ink" }, effect),
            h("span", { class: "text-ink-3 text-[12px]" }, gesture)));

/**
 * Info button + popover (SPEC §12.1, D21): how to move the camera, the credits required by
 * the MIT licence and a non-commercial / no-affiliation note (D26). No donate link and no link to
 * this project's repository (owner decision).
 */
export function mountInfoPopover(): HTMLElement {
    const panel = h("div", {
        class: "glass pointer-events-auto absolute right-0 top-[52px] w-[min(300px,calc(100vw-24px))] rounded-panel p-4 "
            + "text-[13px] leading-relaxed text-ink-2 hidden",
        role: "dialog", "aria-label": "About this viewer"
    },
    h("h2", { class: "text-[15px] font-semibold text-ink mb-3" }, "Camera controls"),
    h("ul", { class: "flex flex-col gap-2.5" },
        row(Hand, "Drag with mouse or one finger", "Orbit around the character"),
        row(ZoomIn, "Scroll wheel or pinch", "Zoom in and out"),
        row(Move, "Right-drag or two fingers", "Move the view"),
        row(MousePointerClick, "Double click or double tap", "Reset the camera")),
    h("hr", { class: "my-4 border-line" }),
    h("p", { class: "text-[12px] text-ink-3" },
        "Parts of the code and the fan gallery come from ", link("https://github.com/Phoshco/model-viewer", "Phoshco/model-viewer"),
        " (MIT). Rendered with ", link("https://github.com/noname0310/babylon-mmd", "babylon-mmd"),
        ". Fan gallery characters and models belong to their creators and game publishers; they load from phoshco.github.io and are not stored here."),
    h("p", { class: "mt-2 text-[12px] text-ink-3" },
        "A free, non-commercial fan tool. Not affiliated with or endorsed by HoYoverse, Kuro Games or any other game publisher."));

    const btn = h("button", {
        type: "button", class: ROUND_BTN, "aria-label": "About and controls", title: "About and controls",
        "aria-expanded": "false", "aria-haspopup": "dialog"
    }, icon(Info, 19));
    const wrap = h("div", { class: "relative" }, btn, panel);

    const setOpen = (open: boolean): void => {
        panel.classList.toggle("hidden", !open);
        btn.setAttribute("aria-expanded", String(open));
    };
    btn.addEventListener("click", () => setOpen(panel.classList.contains("hidden")));
    document.addEventListener("pointerdown", e => {
        if (!wrap.contains(e.target as Node)) setOpen(false);
    });
    document.addEventListener("keydown", e => {
        if (e.key === "Escape" && !panel.classList.contains("hidden")) {
            setOpen(false);
            btn.focus();
        }
    });
    return wrap;
}
