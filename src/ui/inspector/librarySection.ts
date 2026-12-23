import { FolderPlus, KeyRound, Library, Trash2, Upload } from "lucide";

import type { AppActions } from "../../app/actions";
import type { AppState } from "../../app/state";
import { GAME_LABELS } from "../../shared/games";
import { isLibraryGame } from "../../shared/librarySetup";
import { optionRow, PRIMARY_BTN, SECONDARY_BTN } from "../kit/controls";
import { clear, h } from "../kit/dom";
import { icon } from "../kit/icon";

const size = (bytes: number): string => bytes >= 1e9 ? `${(bytes / 1e9).toFixed(1)} GB` : `${Math.max(1, Math.round(bytes / 1e6))} MB`;

/** 16 px on touch screens: iPhones zoom the page into smaller fields. */
export const TEXT_FIELD = "focus-ring h-10 w-full min-w-0 rounded-xl bg-white/[0.06] px-3 text-[14px] pointer-coarse:text-[16px] text-ink ring-1 ring-line placeholder:text-ink-3";

/** "My library" part of the Open model tab (SPEC §13): connect, add whole games, edit the shown model. */
export function createLibrarySection(root: HTMLElement, app: AppActions): { el: HTMLElement; render: (s: AppState) => void } {
    const fine = window.matchMedia("(pointer: fine)").matches;
    const picker = (props: Record<string, unknown>): HTMLInputElement => {
        const input = h("input", { type: "file", multiple: true, class: "hidden", ...props });
        input.addEventListener("change", () => {
            const files = [...(input.files ?? [])];
            input.value = "";
            if (files.length) app.library.scan(files);
        });
        root.append(input);
        return input;
    };
    const zips = picker({ "data-library-input": "files" });
    const folder = picker({ "data-library-input": "folder" });
    folder.webkitdirectory = true;

    const body = h("div", { class: "flex flex-col gap-2" });
    const el = h("section", { class: "mt-4 flex flex-col gap-2 border-t border-line pt-4", "aria-label": "My library" },
        h("h3", { class: "flex items-center gap-2 text-[14px] font-semibold text-ink" }, icon(Library, 16), "My library"), body);

    let last = "";
    const render = (s: AppState): void => {
        const cur = s.current;
        const outfit = cur && isLibraryGame(cur.character.game) ? cur.character.outfits[cur.outfitIndex] : undefined;
        const key = JSON.stringify([s.library.status, s.library.games, cur?.character.key, outfit?.entry.directory, outfit?.label, s.isLoading]);
        if (key === last) return;
        last = key;
        clear(body);

        if (s.library.status !== "on") {
            const busy = s.library.status === "connecting";
            body.append(
                h("p", { class: "text-[13px] leading-snug text-ink-2" },
                    "Keep whole games of models in your own locked library and open them on any of your devices. Only you can see it."),
                h("button", { type: "button", class: PRIMARY_BTN, disabled: busy, onclick: () => app.library.openConnect() },
                    icon(KeyRound, 16), busy ? "Connecting…" : "Connect my library"));
            return;
        }

        body.append(h("ul", { class: "flex flex-col gap-1 text-[13px] text-ink-2" }, ...s.library.games.map(g =>
            h("li", { class: "flex justify-between gap-3" }, GAME_LABELS[g.game].full,
                h("span", { class: "tabular-nums text-ink-3" }, g.models === 0 ? "empty" : `${g.models} model${g.models === 1 ? "" : "s"}, ${size(g.bytes)}`)))));
        body.append(optionRow("Add models", "Pick many .zip downloads at once, even a whole game", () => zips.click(), icon(Upload, 18)));
        if (fine) body.append(optionRow("Add a folder", "A folder with downloads or unpacked models", () => folder.click(), icon(FolderPlus, 18)));

        if (cur && outfit) {
            const character = h("input", { type: "text", class: TEXT_FIELD, "aria-label": "Character name", value: cur.character.base.name, autocomplete: "off" });
            const label = h("input", { type: "text", class: TEXT_FIELD, "aria-label": "Outfit name", value: outfit.label, autocomplete: "off" });
            body.append(h("form", {
                class: "mt-2 flex flex-col gap-2",
                onsubmit: (e: Event) => { e.preventDefault(); app.library.renameCurrent(character.value, label.value); }
            },
            h("p", { class: "text-[13px] font-medium text-ink" }, "This model"), character, label,
            h("div", { class: "flex gap-2" },
                h("button", { type: "submit", class: SECONDARY_BTN + " flex-1", disabled: s.isLoading }, "Save name"),
                h("button", {
                    type: "button", class: SECONDARY_BTN, disabled: s.isLoading, "aria-label": "Remove from library", title: "Remove from library",
                    onclick: () => { if (window.confirm(`Remove ${cur.character.base.name} (${outfit.label}) from your library on every device?`)) app.library.removeCurrent(); }
                }, icon(Trash2, 16)))));
        }
        body.append(h("button", {
            type: "button", class: "focus-ring self-start rounded px-1 py-1 text-[12px] text-ink-3 underline underline-offset-2 hover:text-ink-2 cursor-pointer",
            onclick: () => { if (window.confirm("Disconnect the library on this device? The models stay in the library.")) app.library.disconnect(); }
        }, "Disconnect on this device"));
    };
    return { el, render };
}
