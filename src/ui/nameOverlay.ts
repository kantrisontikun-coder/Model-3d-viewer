import type { AppActions } from "../app/actions";
import type { AppState } from "../app/state";
import { modelKey, upstreamUrl } from "../shared/upstream";
import { clear, h } from "./dom";

/**
 * Character name (upstream CharNameOverlay.tsx: left 120px, centred on the first icon row),
 * plus the new outfit strip (SPEC §4.3) and missing-texture warning chip (SPEC §3.5).
 */
export function mountNameOverlay(root: HTMLElement, app: AppActions): void {
    const name = h("span", { class: "text-xl md:text-2xl" });
    const warning = h("button", {
        class: "pointer-events-auto ml-3 px-2 py-0.5 rounded-full text-xs md:text-sm bg-amber-500/90 text-black font-semibold align-middle hidden",
        title: "Show missing textures",
        onclick: () => app.setTextureReportOpen(true)
    });
    // Local models (SPEC §8) are marked so they are never mistaken for an upstream character.
    const localBadge = h("span", { class: "ml-2 px-2 py-0.5 rounded-full text-xs bg-sky-500/80 text-white align-middle hidden" }, "Local model");
    const titleRow = h("div", { class: "flex items-center" }, name, localBadge, warning);
    const strip = h("div", { class: "pointer-events-auto flex gap-1.5 mt-1 overflow-x-auto no-scrollbar max-w-[calc(100vw-130px)]" });
    const box = h("div", {
        class: "absolute select-none flex flex-col justify-center pointer-events-none",
        style: "left:120px;top:35px;transform:translateY(-25px);min-height:50px;line-height:1.15;"
    }, titleRow, strip);
    root.append(box);

    let lastStripKey = "";
    const render = (s: AppState): void => {
        box.classList.toggle("text-white", s.darkMode);
        box.classList.toggle("text-black", !s.darkMode);
        const cur = s.current;
        name.textContent = cur ? cur.character.base.name : "";
        localBadge.classList.toggle("hidden", cur?.character.game !== "Local");

        const n = s.missingTextures.length;
        warning.classList.toggle("hidden", n === 0);
        warning.textContent = `⚠ ${n} texture${n === 1 ? "" : "s"} missing`;

        const icons = cur ? cur.character.outfits.map(o => (s.outfitIcons[modelKey(o.entry)] ?? "").length).join(",") : "";
        const key = cur ? `${cur.character.key}|${cur.outfitIndex}|${s.isLoading}|${s.darkMode}|${icons}` : "";
        if (key === lastStripKey) return;
        lastStripKey = key;
        clear(strip);
        if (!cur || cur.character.outfits.length < 2) return;
        cur.character.outfits.forEach((o, i) => {
            const active = i === cur.outfitIndex;
            const base = "shrink-0 flex items-center gap-1.5 pl-0.5 pr-2.5 py-0.5 rounded-full text-xs md:text-sm border transition-colors";
            const colors = s.darkMode
                ? (active ? "bg-white text-black border-white" : "bg-black/40 text-white border-white/40 hover:bg-white/20")
                : (active ? "bg-black text-white border-black" : "bg-white/60 text-black border-black/30 hover:bg-black/10");
            strip.append(h("button", {
                class: `${base} ${colors}${s.isLoading && !active ? " opacity-50" : ""}`,
                title: o.label,
                "aria-pressed": active ? "true" : "false",
                onclick: () => app.selectOutfit(i)
            },
            // The outfit's own picture once it has been viewed on this device, else the portrait.
            h("img", {
                src: s.outfitIcons[modelKey(o.entry)] ?? upstreamUrl(o.entry.image),
                alt: "", loading: "lazy", draggable: "false",
                class: "w-7 h-7 md:w-8 md:h-8 rounded-full object-cover bg-black/30"
            }),
            o.label));
        });
    };
    render(app.store.get());
    app.store.subscribe(render);
}
