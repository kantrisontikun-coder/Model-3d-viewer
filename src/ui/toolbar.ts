import type { AppActions } from "../app/actions";
import type { AppState } from "../app/state";
import { upstreamRes } from "../shared/upstream";
import { h } from "./dom";

/**
 * Left toolbar, port of upstream Toolbar.tsx: fixed 50px icons, 10px gaps, upstream icon art.
 * Removed in v1 (SPEC §0): add-second, motion, physics, support. Pose/reference/open
 * buttons arrive in Phase 4. Icons are real buttons so they work with the keyboard.
 */
const STEP = 50;
const GAP = 10;
const BTN = "pointer-events-auto cursor-pointer select-none absolute w-[50px] h-[50px] rounded-lg "
    + "focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-sky-400";

const top = (row: number): string => `${GAP + row * STEP}px`;

function iconButton(label: string, col: number, row: number, src: string, onclick: () => void, padding = 0): { btn: HTMLButtonElement; img: HTMLImageElement } {
    const img = h("img", { src, alt: "", draggable: "false", class: "w-full h-full object-contain pointer-events-none" });
    const btn = h("button", {
        class: BTN, style: `left:${GAP + col * STEP}px;top:${top(row)};padding:${padding}px;`,
        "aria-label": label, title: label, onclick
    }, img);
    return { btn, img };
}

export function mountToolbar(root: HTMLElement, app: AppActions): void {
    const menu = iconButton("Characters", 0, 0, upstreamRes("res/assets/menu.png"), () => app.togglePanel());
    const theme = iconButton("Dark / light mode", 1, 0, upstreamRes("res/assets/light_mode.png"), () => app.toggleDarkMode());
    const stage = iconButton("Stage", 0, 1, upstreamRes("res/assets/paimon.png"), () => app.toggleStage());
    // Our own icon (public/icons/light.svg); the dot shows that this device has its own light settings.
    const light = iconButton("Light", 0, 2, "icons/light.svg", () => app.toggleLightPanel(), 7);
    const lightDot = h("span", { class: "absolute right-1 top-1 w-2.5 h-2.5 rounded-full bg-amber-300 hidden" });
    light.btn.append(lightDot);
    root.append(menu.btn, theme.btn, stage.btn, light.btn);

    const render = (s: AppState): void => {
        theme.img.src = upstreamRes(s.darkMode ? "res/assets/light_mode.png" : "res/assets/dark_mode.png");
        // Upstream disables the theme toggle while the stage is shown (Toolbar.tsx:33-43).
        theme.btn.classList.toggle("is-inactive", s.stageMode);
        theme.btn.disabled = s.stageMode;
        // Upstream hides the stage toggle on the WuWa/NTE tabs (Toolbar.tsx:46).
        const game = s.current?.character.game;
        const noStage = game === "WuWa" || game === "NTE";
        stage.btn.style.display = noStage ? "none" : "";
        stage.btn.setAttribute("aria-pressed", String(s.stageMode));
        // Keep the column compact: the light button takes the mascot's row when the mascot is hidden.
        light.btn.style.top = top(noStage ? 1 : 2);
        // The light icon is white line art: draw it dark on the light background.
        light.img.style.filter = s.darkMode ? "" : "invert(1)";
        lightDot.classList.toggle("hidden", !s.light.hasTweaks);
    };
    render(app.store.get());
    app.store.subscribe(render);
}
