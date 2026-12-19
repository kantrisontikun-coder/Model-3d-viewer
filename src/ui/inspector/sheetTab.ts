import { Grid2x2, LayoutTemplate } from "lucide";

import type { AppActions } from "../../app/actions";
import type { AppState } from "../../app/state";
import { SHEET_MODES } from "../../shared/sheetModes";
import { optionRow } from "../kit/controls";
import { h } from "../kit/dom";
import { icon } from "../kit/icon";
import { createSheetDetails } from "./sheetDetails";

/** Reference sheet tab (SPEC §7, §12.3): pick a layout; progress and preview open as a dialog. */
export function createSheetTab(app: AppActions): { el: HTMLElement; render: (s: AppState) => void } {
    const rows = SHEET_MODES.map(m => optionRow(m.label, m.hint, () => app.createSheet(m.mode),
        icon(m.mode === "design" ? LayoutTemplate : Grid2x2, 18)));
    const note = h("p", { class: "text-[12px] leading-snug text-ink-3" });
    const details = createSheetDetails(app);

    const el = h("div", { class: "flex flex-col gap-2" },
        h("p", { class: "pb-1 text-[13px] leading-snug text-ink-2" }, "Saves one labelled PNG of the current pose."),
        details.el, ...rows, note);

    const render = (s: AppState): void => {
        details.render(s);
        const off = s.sheet.busy || !s.current || s.isLoading;
        for (const r of rows) r.disabled = off;
        note.textContent = s.backdrop === "cutout"
            ? "Transparent background: Cutout is on, so the sheet has no page or panel colour."
            : `Background follows the ${s.darkMode ? "dark" : "light"} look. Choose Cutout in Background for a transparent PNG.`;
        note.classList.toggle("text-signal", s.backdrop === "cutout");
    };
    return { el, render };
}
