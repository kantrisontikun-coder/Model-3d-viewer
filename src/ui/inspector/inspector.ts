import { Frame, FolderOpen, Image, PersonStanding, Sun, X } from "lucide";

import type { AppActions } from "../../app/actions";
import type { AppState, InspectorTab } from "../../app/state";
import { addSwipeToClose, WIDE } from "../kit/bottomSheet";
import { cornerDot, PLAIN_BTN, roundButton } from "../kit/controls";
import { h } from "../kit/dom";
import type { IconDef } from "../kit/icon";
import { createBackgroundTab } from "./backgroundTab";
import { createLightTab } from "./lightTab";
import { createLocalTab } from "./localTab";
import { createPoseTab } from "./poseTab";
import { createSheetTab } from "./sheetTab";

interface TabDef {
    tab: InspectorTab;
    label: string;
    title: string;
    icon: IconDef;
}

/** Rail order. A future "Parts" tab (sub-mesh toggles) slots in here as one more entry. */
const TABS: TabDef[] = [
    { tab: "pose", label: "Pose", title: "Pose", icon: PersonStanding },
    { tab: "light", label: "Light", title: "Light", icon: Sun },
    { tab: "background", label: "Background", title: "Background", icon: Image },
    { tab: "sheet", label: "Reference sheet", title: "Reference sheet", icon: Frame },
    { tab: "local", label: "Open model", title: "Open a model", icon: FolderOpen }
];

/**
 * Inspector (SPEC §12.3): a slim icon rail on the right edge; an icon opens a 300 px glass panel
 * with that tab (phones: a bottom sheet with the tab icons in its header).
 */
export function mountInspector(root: HTMLElement, app: AppActions): void {
    const tabs = {
        pose: createPoseTab(app),
        light: createLightTab(app),
        background: createBackgroundTab(app),
        sheet: createSheetTab(app),
        local: { ...createLocalTab(root, app), render: (): void => undefined }
    };

    // ── Rail ──
    const railBtns = TABS.map(t => roundButton(t.icon, t.label, () => app.toggleInspector(t.tab), PLAIN_BTN));
    const poseDot = cornerDot("bg-signal");
    const lightDot = cornerDot();
    railBtns[0]?.append(poseDot);
    railBtns[1]?.append(lightDot);
    const rail = h("nav", {
        class: "glass pointer-events-auto absolute right-3 top-1/2 -translate-y-1/2 flex flex-col items-center gap-0.5 rounded-full p-1",
        "aria-label": "Tools", style: "margin-right:env(safe-area-inset-right);"
    }, ...railBtns);

    // ── Panel ──
    const title = h("h2", { class: "flex-1 text-[16px] font-semibold text-ink" });
    const close = roundButton(X, "Close panel", () => app.setInspector(null), PLAIN_BTN);
    // Phones: the rail is hidden under the sheet, so the tabs repeat in the sheet's header.
    const phoneTabs = TABS.map(t => roundButton(t.icon, t.label, () => app.setInspector(t.tab), PLAIN_BTN));
    const handle = h("div", { class: "mx-auto mb-1 h-1 w-10 rounded-full bg-white/25 md:hidden", "aria-hidden": "true" });
    const header = h("div", { class: "touch-none select-none px-4 pt-2 md:pt-3" }, handle,
        h("div", { class: "flex items-center gap-1 md:hidden", role: "group", "aria-label": "Tools" }, ...phoneTabs),
        h("div", { class: "flex items-center gap-2 pt-1" }, title, close));
    const body = h("div", { class: "min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-4 pt-2" });
    const panel = h("section", {
        class: "glass-panel pointer-events-auto fixed z-30 flex flex-col overflow-hidden "
            + "inset-x-0 bottom-0 max-h-[60dvh] rounded-t-panel "
            + "md:inset-x-auto md:bottom-auto md:right-[72px] md:top-[68px] md:w-[300px] md:max-h-[calc(100dvh-152px)] md:rounded-panel "
            + "transition-[transform,opacity,visibility] duration-200 ease-out",
        role: "dialog", "aria-labelledby": "inspector-title",
        style: "padding-bottom:env(safe-area-inset-bottom);"
    }, header, body);
    title.id = "inspector-title";
    addSwipeToClose(header, panel, () => app.setInspector(null));
    root.append(rail, panel);

    document.addEventListener("keydown", e => {
        if (e.key === "Escape" && app.store.get().inspector) app.setInspector(null);
    });

    let shownTab: InspectorTab | null = null;
    const render = (s: AppState, prev?: AppState): void => {
        const open = s.inspector;
        panel.classList.toggle("invisible", !open);
        panel.classList.toggle("opacity-0", !open);
        panel.classList.toggle("translate-y-full", !open && !WIDE.matches);
        panel.classList.toggle("translate-x-4", !open && WIDE.matches);
        rail.classList.toggle("hidden", !!open && !WIDE.matches);
        TABS.forEach((t, i) => {
            railBtns[i]?.setAttribute("aria-pressed", String(open === t.tab));
            phoneTabs[i]?.setAttribute("aria-pressed", String(open === t.tab));
        });
        poseDot.classList.toggle("hidden", !s.poseMode);
        lightDot.classList.toggle("hidden", !s.light.hasTweaks);
        if (!open) {
            shownTab = null;
            return;
        }
        if (open !== shownTab) {
            shownTab = open;
            title.textContent = TABS.find(t => t.tab === open)?.title ?? "";
            body.replaceChildren(tabs[open].el);
            body.scrollTop = 0;
            tabs[open].render(s, undefined);
            return;
        }
        tabs[open].render(s, prev);
    };
    render(app.store.get());
    app.store.subscribe(render);
    WIDE.addEventListener("change", () => render(app.store.get()));
}
