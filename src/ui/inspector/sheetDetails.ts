import { Plus, X } from "lucide";

import type { AppActions } from "../../app/actions";
import type { AppState } from "../../app/state";
import { h } from "../kit/dom";
import { icon } from "../kit/icon";

const FIELD = "focus-ring w-full rounded-lg bg-black/30 px-3 py-2 text-[13px] text-ink placeholder:text-ink-3 ring-1 ring-line";
const LABEL = "flex flex-col gap-1 text-[12px] text-ink-3";
const MAX_COLORS = 8;

/** Sets an input's value from the store without fighting the user while they type. */
function sync(el: HTMLInputElement | HTMLTextAreaElement, value: string): void {
    if (document.activeElement !== el && el.value !== value) el.value = value;
}

/**
 * “Sheet details” (Phase 6, D27): title, notes and colour swatches for the shown model, and a
 * watermark that stays on this device. Everything is drawn into the next reference sheet.
 */
export function createSheetDetails(app: AppActions): { el: HTMLElement; render: (s: AppState) => void } {
    const title = h("input", {
        type: "text", maxlength: "80", class: FIELD, "aria-label": "Sheet title", autocomplete: "off",
        oninput: (e: Event) => app.setSheetDetails({ title: (e.currentTarget as HTMLInputElement).value })
    });
    const notes = h("textarea", {
        rows: 3, maxlength: "400", class: FIELD + " resize-y", "aria-label": "Sheet notes",
        placeholder: "e.g. Height 160 cm. Eyes: green. Ribbon only on the left.",
        oninput: (e: Event) => app.setSheetDetails({ notes: (e.currentTarget as HTMLTextAreaElement).value })
    });
    const watermark = h("input", {
        type: "text", maxlength: "60", class: FIELD, "aria-label": "Watermark", autocomplete: "off",
        placeholder: "e.g. © Your name · preview",
        oninput: (e: Event) => app.setSheetDetails({ watermark: (e.currentTarget as HTMLInputElement).value })
    });

    let colors: string[] = [];
    const picker = h("input", { type: "color", class: "sr-only", value: "#c9a86a", tabindex: "-1", "aria-hidden": "true" });
    picker.addEventListener("change", () => {
        const c = picker.value.toLowerCase();
        if (colors.length < MAX_COLORS && !colors.includes(c)) app.setSheetDetails({ colors: [...colors, c] });
    });
    const swatches = h("div", { class: "flex flex-wrap items-center gap-1.5" });
    const addBtn = h("button", {
        type: "button", class: "focus-ring inline-flex h-8 items-center gap-1 rounded-full bg-white/[0.06] px-3 text-[12px] text-ink-2 ring-1 ring-line hover:bg-white/[0.1]",
        onclick: () => picker.click()
    }, icon(Plus, 14), "Add colour");

    const el = h("details", { class: "group rounded-xl bg-white/[0.03] ring-1 ring-line" },
        h("summary", { class: "focus-ring cursor-pointer select-none rounded-xl px-3.5 py-3 text-[14px] font-medium text-ink" }, "Sheet details"),
        h("div", { class: "flex flex-col gap-3 px-3.5 pb-3.5" },
            h("label", { class: LABEL }, "Title", title),
            h("label", { class: LABEL }, "Notes", notes),
            h("div", { class: LABEL }, h("span", {}, "Colours"), swatches, picker),
            h("label", { class: LABEL }, "Watermark (kept on this device)", watermark)));

    let shownColors = "";
    const render = (s: AppState): void => {
        const key = s.current?.character.key ?? "";
        const d = s.sheetDetails.forKey === key ? s.sheetDetails : { ...s.sheetDetails, title: "", notes: "", colors: [] };
        title.placeholder = s.current?.character.base.name ?? "Model name";
        sync(title, d.title);
        sync(notes, d.notes);
        sync(watermark, d.watermark);
        colors = d.colors;
        const sig = colors.join(",");
        if (sig === shownColors) return;
        shownColors = sig;
        const chips: Node[] = colors.map((c, i) => h("button", {
            type: "button", title: `Remove ${c}`, "aria-label": `Remove colour ${c}`,
            class: "focus-ring inline-flex h-8 items-center gap-1.5 rounded-full bg-white/[0.06] pl-1 pr-2 text-[11px] font-mono text-ink-2 ring-1 ring-line hover:bg-white/[0.1]",
            onclick: () => app.setSheetDetails({ colors: colors.filter((_, j) => j !== i) })
        }, h("span", { class: "h-6 w-6 rounded-full ring-1 ring-white/20", style: `background:${c}` }), c, icon(X, 12)));
        if (colors.length < MAX_COLORS) chips.push(addBtn);
        swatches.replaceChildren(...chips);
    };
    return { el, render };
}
