import type { AppActions } from "../app/actions";
import type { AppState } from "../app/state";
import { upstreamRes } from "../shared/upstream";
import { h } from "./dom";

/**
 * Left toolbar, port of upstream Toolbar.tsx: fixed 50px icons, 10px gaps, upstream icon art.
 * Removed in v1 (SPEC §0): add-second, motion, physics, support. Pose/reference/light/open
 * buttons arrive in later phases.
 */
const STEP = 50;
const GAP = 10;
const BTN = "pointer-events-auto cursor-pointer select-none absolute w-[50px] h-[50px] object-contain";

const pos = (col: number, row: number): string => `left:${GAP + col * STEP}px;top:${GAP + row * STEP}px;`;

export function mountToolbar(root: HTMLElement, app: AppActions): void {
    const menu = h("img", { class: BTN, style: pos(0, 0), src: upstreamRes("res/assets/menu.png"), alt: "Characters", title: "Characters", onclick: () => app.togglePanel() });
    const theme = h("img", { class: BTN, style: pos(1, 0), alt: "Dark / light mode", title: "Dark / light mode", onclick: () => app.toggleDarkMode() });
    const stage = h("img", { class: BTN, style: pos(0, 1), src: upstreamRes("res/assets/paimon.png"), alt: "Stage", title: "Stage", onclick: () => app.toggleStage() });
    root.append(menu, theme, stage);

    const render = (s: AppState): void => {
        theme.src = upstreamRes(s.darkMode ? "res/assets/light_mode.png" : "res/assets/dark_mode.png");
        theme.classList.toggle("is-inactive", s.stageMode);
        theme.style.pointerEvents = s.stageMode ? "none" : "auto";
        // Upstream hides the stage toggle on the WuWa/NTE tabs (Toolbar.tsx:46).
        const game = s.current?.character.game;
        stage.style.display = game === "WuWa" || game === "NTE" ? "none" : "";
    };
    render(app.store.get());
    app.store.subscribe(render);
}
