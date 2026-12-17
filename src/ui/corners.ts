import { h } from "./dom";

/** Hint text (upstream DisclaimerText.tsx, re-worded for D10) and credit line (SPEC §4.6). */
export function mountCorners(root: HTMLElement): void {
    root.append(h("div", {
        // Upstream position on wider screens; on phones it moves to the bottom so it never
        // collides with the name and outfit buttons.
        class: "pointer-events-none absolute left-3 bottom-5 sm:left-auto sm:bottom-auto sm:top-2 sm:right-3 text-gray-400 text-xs sm:text-base md:text-lg select-none",
        style: "margin-bottom:env(safe-area-inset-bottom);"
    }, "Double click / tap to reset camera."));

    root.append(h("div", {
        class: "pointer-events-auto absolute bottom-1 right-2 text-[10px] sm:text-xs text-gray-500/80 select-none",
        style: "padding-bottom:env(safe-area-inset-bottom);"
    },
    "Based on ",
    h("a", { href: "https://github.com/Phoshco/model-viewer", target: "_blank", rel: "noopener", class: "underline" }, "Phoshco/model-viewer"),
    " · ",
    h("a", { href: "https://github.com/noname0310/babylon-mmd", target: "_blank", rel: "noopener", class: "underline" }, "babylon-mmd")));
}
