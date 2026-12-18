import { Box } from "lucide";

import type { AppActions } from "../../app/actions";
import type { AppState } from "../../app/state";
import { h } from "../kit/dom";
import { icon } from "../kit/icon";

const SVG = "http://www.w3.org/2000/svg";
const R = 62;
const CIRC = 2 * Math.PI * R;

function svg<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string>): SVGElementTagNameMap[K] {
    const el = document.createElementNS(SVG, tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    return el;
}

/**
 * Loading overlay (SPEC §12.5): blurred dark glass over the scene, the character's portrait in a
 * circle with a progress ring in the element colour, the name, a status line, a bar and a percentage.
 * The element exists only while loading (id kept for scripts/screenshot.mjs, which waits for it to go).
 */
export function mountLoadingOverlay(root: HTMLElement, app: AppActions): void {
    const ring = svg("circle", { cx: "70", cy: "70", r: String(R), fill: "none", "stroke-width": "3", "stroke-linecap": "round", transform: "rotate(-90 70 70)" });
    ring.style.transition = "stroke-dashoffset .35s ease, stroke .3s";
    ring.setAttribute("stroke-dasharray", String(CIRC));
    const rings = svg("svg", { viewBox: "0 0 140 140", class: "absolute inset-0 h-full w-full", "aria-hidden": "true" });
    rings.append(svg("circle", { cx: "70", cy: "70", r: String(R), fill: "none", stroke: "rgba(255,255,255,0.12)", "stroke-width": "3" }), ring);

    const portrait = h("img", { alt: "", draggable: "false", class: "h-full w-full object-cover" });
    const fallback = h("span", { class: "grid h-full w-full place-items-center text-ink-3" }, icon(Box, 34));
    const avatar = h("div", { class: "absolute inset-[14px] overflow-hidden rounded-full bg-[#171a22] ring-1 ring-line" }, portrait, fallback);
    const name = h("p", { class: "max-w-[80vw] truncate text-[17px] font-semibold text-ink" });
    const label = h("p", { class: "text-[13px] text-ink-2" });
    const fill = h("div", { class: "h-full rounded-full transition-[width] duration-300" });
    const pct = h("span", { class: "w-10 text-right text-[12px] tabular-nums text-ink-3" });

    const overlay = h("div", {
        id: "babylonjsLoadingDiv",
        class: "pointer-events-auto fixed inset-0 z-[60] flex flex-col items-center justify-center gap-5 bg-[rgb(8_9_13/0.55)] "
            + "opacity-0 transition-opacity duration-300 backdrop-blur-[18px]",
        role: "status", "aria-live": "polite"
    },
    h("div", { class: "relative h-[140px] w-[140px]" }, rings, avatar),
    h("div", { class: "flex flex-col items-center gap-1 text-center" }, name, label),
    h("div", { class: "flex w-[min(260px,70vw)] items-center gap-3" },
        h("div", { class: "h-1 flex-1 overflow-hidden rounded-full bg-white/10" }, fill), pct));

    let removeTimer = 0;
    const render = (s: AppState): void => {
        const l = s.loading;
        if (l.visible) {
            window.clearTimeout(removeTimer);
            if (!overlay.isConnected) {
                root.append(overlay);
                requestAnimationFrame(() => overlay.classList.remove("opacity-0"));
            } else {
                overlay.classList.remove("opacity-0");
            }
        } else if (overlay.isConnected && !overlay.classList.contains("opacity-0")) {
            overlay.classList.add("opacity-0");
            removeTimer = window.setTimeout(() => overlay.remove(), 320);
        }
        if (!l.visible) return;
        if (portrait.getAttribute("src") !== l.portrait) {
            if (l.portrait) portrait.src = l.portrait;
            else portrait.removeAttribute("src");
        }
        portrait.classList.toggle("hidden", !l.portrait);
        fallback.classList.toggle("hidden", !!l.portrait);
        name.textContent = l.name;
        label.textContent = l.label;
        ring.setAttribute("stroke", l.accent);
        ring.setAttribute("stroke-dashoffset", String(CIRC * (1 - l.percent / 100)));
        fill.style.width = `${l.percent}%`;
        fill.style.background = l.accent;
        pct.textContent = `${l.percent}%`;
    };
    render(app.store.get());
    app.store.subscribe(render);
}
