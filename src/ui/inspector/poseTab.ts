import { RotateCcw } from "lucide";

import type { AppActions } from "../../app/actions";
import type { AppState } from "../../app/state";
import { SECONDARY_BTN } from "../kit/controls";
import { h } from "../kit/dom";
import { icon } from "../kit/icon";

/**
 * Pose tab (SPEC §6, §12.3): pose mode on/off and reset pose. Physics is not part of v1 (D19);
 * this is where a physics switch would go.
 */
export function createPoseTab(app: AppActions): { el: HTMLElement; render: (s: AppState) => void } {
    const knob = h("span", { class: "absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform" });
    const toggle = h("button", {
        type: "button", role: "switch", "aria-checked": "false", "aria-label": "Pose mode",
        class: "focus-ring relative h-6 w-11 shrink-0 rounded-full bg-white/15 transition-colors cursor-pointer "
            + "aria-checked:bg-accent disabled:opacity-40 disabled:cursor-not-allowed",
        onclick: () => app.togglePoseMode()
    }, knob);
    const reset = h("button", { type: "button", class: SECONDARY_BTN + " self-start", onclick: () => app.resetPose() }, icon(RotateCcw, 16), "Reset pose");
    const noSkeleton = h("p", { class: "rounded-lg bg-white/[0.05] px-3 py-2 text-[12px] text-ink-2 hidden" },
        "This model has no skeleton that can be posed.");

    const el = h("div", { class: "flex flex-col gap-4" },
        h("div", { class: "flex items-center gap-3" },
            h("div", { class: "flex flex-1 flex-col" },
                h("span", { class: "text-[14px] font-medium text-ink" }, "Pose mode"),
                h("span", { class: "text-[12px] leading-snug text-ink-3" }, "Tap a round joint handle, then drag the rings to rotate it. The camera still orbits.")),
            toggle),
        noSkeleton,
        reset);

    const render = (s: AppState): void => {
        toggle.disabled = !s.canPose;
        toggle.setAttribute("aria-checked", String(s.poseMode));
        knob.style.transform = s.poseMode ? "translateX(20px)" : "";
        noSkeleton.classList.toggle("hidden", s.canPose || !s.current);
        reset.disabled = !s.canPose;
    };
    return { el, render };
}
