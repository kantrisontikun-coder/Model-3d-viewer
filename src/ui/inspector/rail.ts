import { Frame, Moon, Orbit, PersonStanding, RotateCcw, Sun, SunMoon } from "lucide";

import type { AppActions } from "../../app/actions";
import type { AppState } from "../../app/state";
import { cornerDot, PLAIN_BTN, roundButton } from "../kit/controls";
import { h } from "../kit/dom";
import { icon } from "../kit/icon";

/**
 * Inspector rail on the right edge (SPEC §12.3). Phase 5 step 1: each icon still opens the
 * existing tool directly; step 3 turns the rail into tabs of one glass panel.
 */
export function mountRail(root: HTMLElement, app: AppActions): void {
    const btn = roundButton;
    const pose = btn(PersonStanding, "Pose mode", () => app.togglePoseMode(), PLAIN_BTN);
    const resetPose = btn(RotateCcw, "Reset pose", () => app.resetPose(), PLAIN_BTN);
    const light = btn(Sun, "Light", () => app.toggleLightPanel(), PLAIN_BTN);
    const lightDot = cornerDot();
    light.append(lightDot);
    const stage = btn(Orbit, "Stage", () => app.toggleStage(), PLAIN_BTN);
    const theme = btn(Moon, "Dark / light background", () => app.toggleDarkMode(), PLAIN_BTN);
    const sheet = btn(Frame, "Reference sheet", () => app.openSheetChooser(), PLAIN_BTN);
    const divider = (): HTMLElement => h("div", { class: "mx-2.5 my-0.5 h-px bg-line" });

    const rail = h("nav", {
        class: "glass pointer-events-auto absolute right-3 top-1/2 -translate-y-1/2 flex flex-col items-center gap-0.5 rounded-full p-1",
        "aria-label": "Tools",
        style: "margin-right:env(safe-area-inset-right);"
    }, pose, resetPose, divider(), light, stage, theme, divider(), sheet);
    root.append(rail);

    let lastThemeIcon: unknown = Moon;
    const render = (s: AppState): void => {
        pose.disabled = !s.canPose;
        pose.title = s.canPose ? "Pose mode" : "Pose mode (this model has no posable skeleton)";
        pose.setAttribute("aria-pressed", String(s.poseMode));
        resetPose.classList.toggle("hidden", !(s.poseMode && s.canPose));

        light.setAttribute("aria-pressed", String(s.lightPanelOpen));
        lightDot.classList.toggle("hidden", !s.light.hasTweaks);

        // Upstream hides the stage on WuWa/NTE characters (Toolbar.tsx:46).
        const game = s.current?.character.game;
        stage.classList.toggle("hidden", game === "WuWa" || game === "NTE");
        stage.setAttribute("aria-pressed", String(s.stageMode));
        // Upstream: the theme toggle is off while the stage is shown (Toolbar.tsx:33-43).
        theme.disabled = s.stageMode;
        theme.title = s.stageMode ? "Dark / light background (turn the stage off first)" : "Dark / light background";
        const themeIcon = s.stageMode ? SunMoon : s.darkMode ? Moon : Sun;
        if (themeIcon !== lastThemeIcon) theme.replaceChildren(icon(themeIcon, 19));
        lastThemeIcon = themeIcon;

        sheet.disabled = s.sheet.busy || !s.current || s.isLoading;
    };
    render(app.store.get());
    app.store.subscribe(render);
}
