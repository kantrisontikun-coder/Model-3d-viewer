import { X } from "lucide";

import type { IconDef } from "./icon";
import { icon } from "./icon";
import { h } from "./dom";

/**
 * Shared building blocks of the glass UI (SPEC §12). Class strings live here so every round
 * button, capsule and panel looks the same.
 */

/** Round glass button with one icon (HUD, rail). 44 px = comfortable touch target. */
export const ROUND_BTN = "glass focus-ring pointer-events-auto relative grid place-items-center w-11 h-11 rounded-full text-ink "
    + "transition-colors hover:bg-[rgb(30_33_44/0.82)] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer aria-pressed:text-accent";

/** Button inside a glass capsule or rail (no glass of its own). */
export const PLAIN_BTN = "focus-ring pointer-events-auto relative grid place-items-center w-10 h-10 sm:w-11 sm:h-11 rounded-full text-ink-2 "
    + "transition-colors hover:text-ink hover:bg-hover disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer "
    + "aria-pressed:text-accent aria-pressed:bg-accent-soft";

export function roundButton(def: IconDef, label: string, onclick: () => void, cls = ROUND_BTN): HTMLButtonElement {
    return h("button", { type: "button", class: cls, "aria-label": label, title: label, onclick }, icon(def, 19));
}

/** Small status dot in a button's corner (e.g. "this device has its own light settings"). */
export function cornerDot(color = "bg-warn"): HTMLSpanElement {
    return h("span", { class: `absolute right-2 top-2 w-2 h-2 rounded-full ${color} ring-2 ring-[rgb(15_17_23)] hidden` });
}

/** Text buttons: one filled primary action per view, the rest quiet. */
export const PRIMARY_BTN = "focus-ring pointer-events-auto inline-flex items-center justify-center gap-2 h-10 rounded-full px-4 text-[13px] font-semibold "
    + "bg-accent text-[#0f1117] hover:bg-[#a4aaff] transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed";
export const SECONDARY_BTN = "focus-ring pointer-events-auto inline-flex items-center justify-center gap-2 h-10 rounded-full px-4 text-[13px] font-medium "
    + "bg-white/[0.07] text-ink ring-1 ring-line hover:bg-white/[0.12] transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed";

/** A full-width choice with a title and a one-line explanation (sheet layouts, file pickers). */
export function optionRow(title: string, hint: string, onclick: () => void, lead?: Node): HTMLButtonElement {
    return h("button", {
        type: "button",
        class: "focus-ring flex w-full items-center gap-3 rounded-xl bg-white/[0.04] px-3.5 py-3 text-left ring-1 ring-line "
            + "hover:bg-white/[0.08] hover:ring-line-strong transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed",
        onclick
    }, lead ? h("span", { class: "text-ink-2" }, lead) : null,
    h("span", { class: "flex min-w-0 flex-col" },
        h("span", { class: "text-[14px] font-medium text-ink" }, title),
        h("span", { class: "text-[12px] leading-snug text-ink-3" }, hint)));
}

/** Header row of a panel or dialog: title and a close button. */
export function panelHeader(title: string, closeLabel: string, onClose: () => void): HTMLElement {
    return h("div", { class: "flex items-center gap-2" },
        h("h2", { class: "flex-1 text-[16px] font-semibold text-ink" }, title),
        h("button", {
            type: "button", class: "focus-ring grid h-9 w-9 place-items-center rounded-full text-ink-2 hover:bg-hover hover:text-ink cursor-pointer",
            "aria-label": closeLabel, onclick: onClose
        }, icon(X, 18)));
}
