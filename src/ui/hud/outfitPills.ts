import type { AppActions } from "../../app/actions";
import type { AppState } from "../../app/state";
import { modelKey, portraitUrl } from "../../shared/upstream";
import { clear, h } from "../kit/dom";

// One glass capsule holding plain pills: blur inside a scrolling row would show the row's edges.
const PILL = "focus-ring pointer-events-auto shrink-0 flex items-center gap-2 h-9 pl-0.5 pr-3 rounded-full "
    + "text-[13px] font-medium transition-colors cursor-pointer";

/**
 * Outfit pills (SPEC §4.3, §12.1): one per outfit, with the outfit's own picture once it was
 * viewed on this device (else the character portrait). Only shown when there are several outfits.
 */
export function mountOutfitPills(app: AppActions): HTMLElement {
    const strip = h("div", {
        class: "glass pointer-events-auto flex w-fit max-w-full gap-0.5 overflow-x-auto no-scrollbar min-w-0 rounded-full p-1",
        role: "group", "aria-label": "Outfits"
    });

    let lastKey: string | null = null; // null: the first render always runs (hides the empty strip)
    const render = (s: AppState): void => {
        const cur = s.current;
        const icons = cur ? cur.character.outfits.map(o => (s.outfitIcons[modelKey(o.entry)] ?? "").length).join(",") : "";
        const key = cur ? `${cur.character.key}|${cur.outfitIndex}|${s.isLoading}|${icons}` : "";
        if (key === lastKey) return;
        lastKey = key;
        clear(strip);
        const show = !!cur && cur.character.outfits.length > 1;
        strip.classList.toggle("hidden", !show);
        if (!cur || !show) return;
        cur.character.outfits.forEach((o, i) => {
            const active = i === cur.outfitIndex;
            const state = active
                ? "text-ink bg-accent-soft"
                : "text-ink-2 hover:text-ink hover:bg-hover" + (s.isLoading ? " opacity-50" : "");
            const pill = h("button", {
                type: "button", class: `${PILL} ${state}`, title: o.label,
                "aria-pressed": active ? "true" : "false",
                onclick: () => app.selectOutfit(i)
            },
            h("img", {
                src: s.outfitIcons[modelKey(o.entry)] ?? portraitUrl(o.entry.image),
                alt: "", loading: "lazy", draggable: "false",
                class: "w-8 h-8 rounded-full object-cover bg-white/5 ring-1 ring-line"
            }),
            o.label);
            strip.append(pill);
            if (active) requestAnimationFrame(() => pill.scrollIntoView({ block: "nearest", inline: "nearest" }));
        });
    };
    render(app.store.get());
    app.store.subscribe(render);
    return strip;
}
