import { FileArchive, FolderOpen } from "lucide";

import type { AppActions } from "../../app/actions";
import type { AppState } from "../../app/state";
import { optionRow } from "../kit/controls";
import { h } from "../kit/dom";
import { icon } from "../kit/icon";
import { createLibrarySection } from "./librarySection";

/** Desktop-style pointer: folder picking and drag & drop are offered there (SPEC §8). */
const finePointer = (): boolean => window.matchMedia("(pointer: fine)").matches;

/**
 * Local tab (SPEC §8, §12.3): open a .zip / .bpmx / .vrm (all devices) or a folder (desktop).
 * Nothing is uploaded. Page-wide drop and the "several models" chooser live in overlay/localDialogs.
 */
export function createLocalTab(root: HTMLElement, app: AppActions): { el: HTMLElement; render: (s: AppState) => void } {
    const fileInput = h("input", { type: "file", multiple: true, class: "hidden" });
    // iOS greys out file types it doesn't know (e.g. .bpmx), so only filter on desktop.
    if (finePointer()) fileInput.accept = ".zip,.bpmx,.pmx,.pmd,.vrm,application/zip";
    fileInput.addEventListener("change", () => {
        const files = [...(fileInput.files ?? [])];
        fileInput.value = "";
        if (files.length) app.openLocalFiles(files);
    });
    const folderInput = h("input", { type: "file", class: "hidden" });
    folderInput.webkitdirectory = true;
    folderInput.addEventListener("change", () => {
        const files = [...(folderInput.files ?? [])];
        folderInput.value = "";
        if (files.length) app.openLocalFiles(files);
    });
    root.append(fileInput, folderInput);

    const desktop = finePointer();
    const library = createLibrarySection(root, app);
    const el = h("div", { class: "flex flex-col gap-2" },
        h("p", { class: "pb-1 text-[13px] leading-snug text-ink-2" },
            "Open a model from this device. Nothing is uploaded; it stays until you pick another character or reload."),
        optionRow("Open .zip, .bpmx or .vrm", "A zip with the model folder (.pmx/.pmd + textures), one .bpmx file, or a VRM avatar (.vrm)", () => fileInput.click(), icon(FileArchive, 18)),
        desktop ? optionRow("Open folder", "The folder that holds the .pmx and its textures", () => folderInput.click(), icon(FolderOpen, 18)) : null,
        desktop ? h("p", { class: "pt-1 text-[12px] text-ink-3" }, "You can also drop a zip, a .bpmx, a .vrm or a model folder anywhere on the page.") : null,
        library.el);
    return { el, render: library.render };
}
