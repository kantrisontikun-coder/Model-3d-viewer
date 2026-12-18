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
