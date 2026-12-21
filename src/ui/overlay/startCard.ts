import { FolderOpen, LayoutGrid } from "lucide";

import type { AppActions } from "../../app/actions";
import type { AppState } from "../../app/state";
import { BRAND_NAME, BRAND_PITCH, BRAND_TAGLINE } from "../../shared/brand";
import { PRIMARY_BTN, SECONDARY_BTN } from "../kit/controls";
import { h } from "../kit/dom";
import { icon } from "../kit/icon";
import { logoMark } from "../kit/logo";

const finePointer = (): boolean => window.matchMedia("(pointer: fine)").matches;

/**
 * Start screen (Phase 6, owner choice 2026-12-21): a visit without a character link opens on
 * "open your own model", with the game characters one step away in the fan gallery.
 * Hidden as soon as any model is loading or shown.
 */
export function mountStartCard(root: HTMLElement, app: AppActions): void {
    const fileInput = h("input", { type: "file", multiple: true, class: "hidden", "aria-hidden": "true", tabindex: "-1" });
    // iOS greys out file types it doesn't know (e.g. .bpmx), so only filter on desktop.
    if (finePointer()) fileInput.accept = ".zip,.bpmx,.pmx,.pmd,.vrm,application/zip";
    fileInput.addEventListener("change", () => {
        const files = [...(fileInput.files ?? [])];
        fileInput.value = "";
        if (files.length) app.openLocalFiles(files);
    });

    const open = h("button", { type: "button", class: `${PRIMARY_BTN} h-11 w-full text-[14px]`, onclick: () => fileInput.click() },
        icon(FolderOpen, 18), "Open your model");
    const gallery = h("button", { type: "button", class: `${SECONDARY_BTN} h-11 w-full text-[14px]`, onclick: () => app.togglePanel() },
        icon(LayoutGrid, 18), "Browse fan gallery");
    const galleryNote = h("p", { class: "text-[12px] leading-snug text-ink-3" });

    const card = h("section", {
        class: "glass-panel pointer-events-auto w-full max-w-[400px] rounded-panel p-6 flex flex-col gap-4 text-center",
        "aria-labelledby": "start-title"
    },
    h("div", { class: "flex flex-col items-center gap-1.5" },
        logoMark(56),
        h("h1", { id: "start-title", class: "mt-2 text-[24px] font-semibold tracking-[-0.02em] text-ink" }, BRAND_NAME),
        h("p", { class: "text-[15px] font-medium text-ink" }, BRAND_TAGLINE),
        h("p", { class: "text-[13px] leading-snug text-ink-2" }, BRAND_PITCH)),
    h("div", { class: "flex flex-col gap-2" }, open,
        h("p", { class: "text-[12px] leading-snug text-ink-3" },
            "VRM avatar (.vrm), a zip of an MMD model folder, or .bpmx. Your file stays on this device.",
            finePointer() ? " You can also drop it anywhere on the page." : "")),
    h("div", { class: "flex flex-col gap-2" }, gallery, galleryNote));

    const layer = h("div", {
        class: "pointer-events-none fixed inset-0 z-10 flex items-center justify-center p-4 hidden",
        style: "padding-top:calc(env(safe-area-inset-top) + 72px);padding-bottom:calc(env(safe-area-inset-bottom) + 72px);"
    }, card);
    root.append(fileInput, layer);

    const render = (s: AppState): void => {
        layer.classList.toggle("hidden", !s.startScreen || !!s.current || s.isLoading || s.panelOpen);
        const ready = s.phase === "ready" && Object.values(s.byGame).some(list => list.length > 0);
        gallery.disabled = !ready;
        galleryNote.textContent = s.phase === "booting" ? "Loading the fan gallery…"
            : ready ? "Fan-made models of game characters, to look at and pose for fun."
                : "The fan gallery could not be loaded right now.";
    };
    render(app.store.get());
    app.store.subscribe(render);
}
