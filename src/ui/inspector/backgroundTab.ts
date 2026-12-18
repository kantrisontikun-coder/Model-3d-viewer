import { Orbit } from "lucide";

import type { AppActions } from "../../app/actions";
import type { AppState } from "../../app/state";
import type { Backdrop } from "../../shared/types";
import { upstreamRes } from "../../shared/upstream";
import { h } from "../kit/dom";
import { icon } from "../kit/icon";

const CHECKER = "repeating-conic-gradient(#b4b7be 0% 25%, #cfd1d6 0% 50%) 0 0 / 14px 14px";

const OPTIONS: { value: Backdrop; label: string; swatch: string; hint: string }[] = [
    { value: "stage", label: "Stage", hint: "Element sphere with sparkles (the original look)", swatch: "radial-gradient(circle at 50% 70%, #6b5a8e, #191226 75%)" },
    { value: "hoyo-dark", label: "Hoyo dark", hint: "Night sky image", swatch: `center / cover url("${upstreamRes("res/stages/hoyo_dark.png")}") #111` },
    { value: "hoyo-light", label: "Hoyo light", hint: "Light sky image", swatch: `center / cover url("${upstreamRes("res/stages/hoyo.png")}") #eee` },
    { value: "studio-dark", label: "Studio dark", hint: "Flat dark grey", swatch: "#1b1d23" },
    { value: "studio-light", label: "Studio light", hint: "Flat light grey", swatch: "#e7e8ec" },
    { value: "cutout", label: "Cutout", hint: "Transparent: reference sheets are saved without a background", swatch: CHECKER }
];

/** Background tab (SPEC §12.3): one choice, kept on this device and across characters. */
export function createBackgroundTab(app: AppActions): { el: HTMLElement; render: (s: AppState) => void } {
    const buttons = OPTIONS.map(o => h("button", {
        type: "button", title: o.hint, "aria-pressed": "false",
        class: "focus-ring group flex flex-col gap-1.5 rounded-xl p-1.5 text-left ring-1 ring-line hover:ring-line-strong "
            + "aria-pressed:ring-2 aria-pressed:ring-accent cursor-pointer transition-shadow",
        onclick: () => app.setBackdrop(o.value)
    },
    h("span", { class: "grid h-14 place-items-center rounded-lg text-white/80", style: `background:${o.swatch}` },
        o.value === "stage" ? icon(Orbit, 20) : null),
    h("span", { class: "px-1 pb-0.5 text-[13px] font-medium text-ink-2 group-aria-pressed:text-ink" }, o.label)));
    const hint = h("p", { class: "text-[12px] leading-snug text-ink-3" });

    const el = h("div", { class: "flex flex-col gap-3" },
        h("div", { class: "grid grid-cols-2 gap-2", role: "group", "aria-label": "Background" }, ...buttons),
        hint);

    const render = (s: AppState): void => {
        OPTIONS.forEach((o, i) => buttons[i]?.setAttribute("aria-pressed", String(s.backdrop === o.value)));
        hint.textContent = OPTIONS.find(o => o.value === s.backdrop)?.hint ?? "";
    };
    return { el, render };
}
