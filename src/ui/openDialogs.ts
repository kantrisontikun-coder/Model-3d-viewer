import type { AppActions } from "../app/actions";
import type { AppState } from "../app/state";
import { clear, h } from "./kit/dom";

const CARD = "bg-[rgb(44,48,50)] text-white rounded-2xl shadow-2xl w-full max-w-sm p-4 flex flex-col gap-3";
const OPTION = "text-left px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 flex flex-col";

/** Desktop-style pointer: folder picking and drag & drop are offered there (SPEC §8). */
const finePointer = (): boolean => window.matchMedia("(pointer: fine)").matches;

/**
 * 📂 Open local model (SPEC §8): picker dialog, desktop drag & drop (files or folders),
 * and the chooser shown when the files hold several models. Nothing is uploaded.
 */
export function mountOpenDialogs(root: HTMLElement, app: AppActions): void {
    const fileInput = h("input", { type: "file", multiple: true, class: "hidden" });
    // iOS greys out file types it doesn't know (e.g. .bpmx), so only filter on desktop.
    if (finePointer()) fileInput.accept = ".zip,.bpmx,.pmx,.pmd,application/zip";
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

    const backdrop = h("div", { class: "pointer-events-auto fixed inset-0 z-40 bg-black/60 flex items-center justify-center p-3 hidden" });
    backdrop.addEventListener("click", e => {
        if (e.target !== backdrop) return;
        if (app.store.get().localChoice) app.cancelLocalChoice();
        else app.setOpenDialog(false);
    });
    root.append(backdrop);

    // Drag & drop anywhere on the page (desktop).
    const dropHint = h("div", { class: "pointer-events-none fixed inset-3 z-50 rounded-3xl border-4 border-dashed border-white/70 bg-black/50 text-white text-2xl font-semibold flex items-center justify-center hidden" }, "Drop to open the model");
    root.append(dropHint);
    const hasFiles = (e: DragEvent): boolean => !!e.dataTransfer && [...e.dataTransfer.types].includes("Files");
    let depth = 0;
    window.addEventListener("dragenter", e => { if (hasFiles(e)) { depth++; dropHint.classList.remove("hidden"); } });
    window.addEventListener("dragleave", e => { if (hasFiles(e) && --depth <= 0) { depth = 0; dropHint.classList.add("hidden"); } });
    window.addEventListener("dragover", e => { if (hasFiles(e)) e.preventDefault(); });
    window.addEventListener("drop", e => {
        if (!hasFiles(e) || !e.dataTransfer) return;
        e.preventDefault();
        depth = 0;
        dropHint.classList.add("hidden");
        app.openLocalDrop(e.dataTransfer); // reads the items synchronously
    });

    document.addEventListener("keydown", e => {
        if (e.key !== "Escape") return;
        const s = app.store.get();
        if (s.localChoice) app.cancelLocalChoice();
        else if (s.openDialog) app.setOpenDialog(false);
    });

    let shown = "";
    const render = (s: AppState): void => {
        const view = s.localChoice ? `choice:${s.localChoice.label}` : s.openDialog ? "open" : "";
        if (view === shown) return;
        shown = view;
        backdrop.classList.toggle("hidden", view === "");
        clear(backdrop);
        const header = (title: string, close: () => void): HTMLElement => h("div", { class: "flex items-center justify-between" },
            h("h2", { class: "text-lg font-semibold" }, title),
            h("button", { class: "text-xl px-2", "aria-label": "Close", onclick: close }, "✕"));
        if (s.localChoice) {
            const c = s.localChoice;
            backdrop.append(h("div", { class: `${CARD} max-h-[80vh]`, role: "dialog", "aria-modal": "true", "aria-label": "Choose a model" },
                header("Choose a model", () => app.cancelLocalChoice()),
                h("p", { class: "text-sm text-gray-300 break-all" }, `${c.label} contains ${c.paths.length} models.`),
                h("div", { class: "flex flex-col gap-2 overflow-y-auto" },
                    ...c.paths.map(p => h("button", { class: OPTION, onclick: () => app.chooseLocalModel(p) },
                        h("span", { class: "font-semibold break-all" }, p.slice(p.lastIndexOf("/") + 1)),
                        h("span", { class: "text-xs text-gray-400 break-all" }, p))))));
        } else if (s.openDialog) {
            const desktop = finePointer();
            backdrop.append(h("div", { class: CARD, role: "dialog", "aria-modal": "true", "aria-label": "Open local model" },
                header("Open local model", () => app.setOpenDialog(false)),
                h("p", { class: "text-sm text-gray-300" }, "The model stays on this device — nothing is uploaded. It is shown until you pick another character or reload."),
                h("button", { class: OPTION, onclick: () => fileInput.click() },
                    h("span", { class: "font-semibold" }, "Open .zip or .bpmx"),
                    h("span", { class: "text-xs text-gray-300" }, "A zip with the model folder (.pmx/.pmd + textures), or a single .bpmx")),
                desktop ? h("button", { class: OPTION, onclick: () => folderInput.click() },
                    h("span", { class: "font-semibold" }, "Open folder"),
                    h("span", { class: "text-xs text-gray-300" }, "The folder that holds the .pmx and its textures")) : null,
                desktop ? h("p", { class: "text-xs text-gray-400" }, "Tip: you can also drop a zip, a .bpmx or a model folder anywhere on the page.") : null));
        }
    };
    render(app.store.get());
    app.store.subscribe(render);
}
