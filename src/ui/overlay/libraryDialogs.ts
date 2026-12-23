import { ExternalLink } from "lucide";

import type { AppActions } from "../../app/actions";
import type { AppState, LibraryRow } from "../../app/state";
import { GAME_LABELS } from "../../shared/games";
import type { LibraryGameId } from "../../shared/librarySetup";
import { LIBRARY_GAMES, NEW_KEY_URL } from "../../shared/librarySetup";
import { TEXT_FIELD } from "../inspector/librarySection";
import { panelHeader, PRIMARY_BTN, SECONDARY_BTN } from "../kit/controls";
import { clear, h } from "../kit/dom";
import { icon } from "../kit/icon";
import { MODAL_BACKDROP, modalCard } from "../kit/modal";

/** Dialogs of the private library (SPEC §13): connect with a key, confirm found models, progress. */
export function mountLibraryDialogs(root: HTMLElement, app: AppActions): void {
    const backdrop = h("div", { class: MODAL_BACKDROP });
    root.append(backdrop);
    document.addEventListener("keydown", e => {
        const l = app.store.get().library;
        if (e.key !== "Escape" || l.busy) return;
        if (l.connectOpen) app.library.closeConnect();
        else if (l.review) app.library.cancelReview();
    });

    // ── Connect ──
    const keyInput = h("input", { type: "password", class: TEXT_FIELD, "aria-label": "Library key", placeholder: "github_pat_…", autocomplete: "off", spellcheck: false });
    const error = h("p", { class: "text-[13px] leading-snug text-warn", role: "alert" });
    const connectBtn = h("button", { type: "submit", class: PRIMARY_BTN });
    const repos = LIBRARY_GAMES.map(g => g.repo).join(" and ");
    const connectCard = modalCard("Connect my library", "max-w-md max-h-[92dvh] overflow-y-auto",
        panelHeader("Connect my library", "Close", () => app.library.closeConnect()),
        h("ol", { class: "flex list-decimal flex-col gap-2 pl-5 text-[13px] leading-snug text-ink-2" },
            h("li", {}, h("a", { href: NEW_KEY_URL, target: "_blank", rel: "noopener", class: "focus-ring inline-flex items-center gap-1 font-medium text-accent underline underline-offset-2" },
                "Create a key on GitHub", icon(ExternalLink, 13)), " (most of the form is filled in)."),
            h("li", {}, "Under “Repository access” choose “Only select repositories” and pick ", h("b", { class: "font-medium text-ink" }, repos), "."),
            h("li", {}, "Press “Generate token”, copy the key and paste it here.")),
        h("form", {
            class: "flex flex-col gap-2",
            onsubmit: (e: Event) => { e.preventDefault(); app.library.connect(keyInput.value); }
        }, keyInput, error, connectBtn),
        h("p", { class: "text-[12px] leading-snug text-ink-3" }, "The key stays in this browser and only opens your library. Anyone who has it can read and change the library, so don't share it."));

    let shown = "";
    const show = (name: string, build: () => HTMLElement): void => {
        if (shown === name) return;
        shown = name;
        clear(backdrop);
        backdrop.append(build());
    };

    let review: AppState["library"]["review"] = null;
    const render = (s: AppState): void => {
        const l = s.library;
        const open = !!l.busy || l.connectOpen || !!l.review;
        backdrop.classList.toggle("hidden", !open);
        if (!open) {
            shown = "";
            review = null;
            clear(backdrop);
            keyInput.value = "";
        } else if (l.connectOpen) {
            show("connect", () => connectCard);
            error.textContent = l.error;
            error.classList.toggle("hidden", !l.error);
            connectBtn.disabled = l.status === "connecting";
            connectBtn.textContent = l.status === "connecting" ? "Connecting…" : "Connect";
        } else if (l.busy) {
            show("busy", () => busy.el);
            busy.render(l.busy);
        } else if (l.review && l.review !== review) {
            review = l.review;
            shown = "";
            show("review", () => reviewCard(app, l.games.map(g => g.game), review));
        }
    };
    const busy = createBusyCard(app);
    render(app.store.get());
    app.store.subscribe(render);
}

/** Progress of looking through files and of adding models. */
function createBusyCard(app: AppActions): { el: HTMLElement; render: (b: NonNullable<AppState["library"]["busy"]>) => void } {
    const title = h("p", { class: "text-[15px] font-semibold tabular-nums" });
    const detail = h("p", { class: "min-h-[1.2em] break-all text-[12px] text-ink-3" });
    const bar = h("div", { class: "h-full rounded-full bg-accent transition-[width]" });
    const stop = h("button", { type: "button", class: SECONDARY_BTN, onclick: () => app.library.stop() }, "Stop");
    const el = modalCard("My library", "max-w-sm items-center text-center", title,
        h("div", { class: "h-1.5 w-full overflow-hidden rounded-full bg-white/10" }, bar), detail, stop);
    el.setAttribute("aria-live", "polite");
    return {
        el,
        render: b => {
            title.textContent = b.title;
            detail.textContent = b.detail;
            bar.style.width = `${Math.min(100, b.percent)}%`;
            stop.classList.toggle("hidden", !b.canStop);
        }
    };
}

function reviewCard(app: AppActions, games: readonly LibraryGameId[], review: AppState["library"]["review"]): HTMLElement {
    const rows: LibraryRow[] = (review?.rows ?? []).map(r => ({ ...r }));
    const problems = review?.problems ?? [];
    const add = h("button", { type: "button", class: PRIMARY_BTN, onclick: () => app.library.add(game.value as LibraryGameId, rows) });
    const refresh = (): void => {
        const n = rows.filter(r => r.use).length;
        add.disabled = n === 0;
        add.textContent = n === 1 ? "Add 1 model" : `Add ${n} models`;
    };
    const game = h("select", { class: TEXT_FIELD + " cursor-pointer", "aria-label": "Game" },
        ...games.map(g => h("option", { value: g, class: "bg-[#14161d]" }, GAME_LABELS[g].full)));
    game.value = review?.game ?? games[0] ?? "";

    const list = rows.map(r => h("li", { class: "grid grid-cols-[auto_1fr_1fr] items-center gap-x-2 gap-y-1 rounded-xl bg-white/[0.04] p-2.5 ring-1 ring-line" },
        h("input", {
            type: "checkbox", checked: r.use, class: "h-5 w-5 cursor-pointer accent-[var(--color-accent)]", "aria-label": `Add ${r.character}`,
            onchange: (e: Event) => { r.use = (e.currentTarget as HTMLInputElement).checked; refresh(); }
        }),
        h("input", { type: "text", class: TEXT_FIELD, "aria-label": "Character name", value: r.character, oninput: (e: Event) => { r.character = (e.currentTarget as HTMLInputElement).value; } }),
        h("input", { type: "text", class: TEXT_FIELD, "aria-label": "Outfit name", value: r.outfit, oninput: (e: Event) => { r.outfit = (e.currentTarget as HTMLInputElement).value; } }),
        h("span", { class: "col-span-2 col-start-2 truncate text-[11px] text-ink-3", title: r.source }, r.isCharacter ? r.source : `Looks like a weapon or prop, ${r.source}`)));
    refresh();
    return modalCard("Add to my library", "max-w-xl max-h-[92dvh]",
        panelHeader("Add to my library", "Cancel", () => app.library.cancelReview()),
        rows.length > 0 ? h("label", { class: "flex items-center gap-3 text-[13px] text-ink-2" }, "Game", game) : null,
        rows.length > 0 ? h("p", { class: "text-[12px] leading-snug text-ink-3" }, "Check the names: character, then outfit. The same character name puts models together as outfits.") : null,
        h("ul", { class: "flex min-h-0 flex-col gap-2 overflow-y-auto" }, ...list,
            ...problems.map(p => h("li", { class: "rounded-xl bg-warn/10 px-3 py-2 text-[12px] leading-snug text-ink-2" }, h("b", { class: "break-all font-medium text-ink" }, p.name), " — ", p.reason))),
        h("div", { class: "flex justify-end gap-2" },
            h("button", { type: "button", class: SECONDARY_BTN, onclick: () => app.library.cancelReview() }, rows.length > 0 ? "Cancel" : "Close"),
            rows.length > 0 ? add : null));
}
