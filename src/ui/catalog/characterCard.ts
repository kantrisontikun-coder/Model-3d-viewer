import { Shirt } from "lucide";

import type { Character } from "../../shared/types";
import { portraitUrl } from "../../shared/upstream";
import { h } from "../kit/dom";
import { icon } from "../kit/icon";

/** Rarity bar colour (D22): 5★/S gold, 4★/A purple, NPC (upstream rarity 6) red, extras grey. */
export function rarityColor(c: Character): string {
    if (c.game === "Extra" || c.game === "Local") return "var(--color-rar-none)";
    if (c.base.rarity === 5) return "var(--color-rar-5)";
    if (c.base.rarity === 4) return "var(--color-rar-4)";
    if (c.base.rarity === 6) return "var(--color-rar-npc)";
    return "var(--color-rar-none)";
}

/**
 * Catalog card (SPEC §12.2): portrait on a faint rarity glow, bottom gradient with the name,
 * a 3 px rarity bar, and an outfit count when the character has more than one outfit.
 * No blur on cards: hundreds of backdrop filters would make scrolling slow on phones.
 */
export function characterCard(c: Character, active: boolean, onSelect: () => void): HTMLButtonElement {
    const rar = rarityColor(c);
    const outfits = c.outfits.length;
    const label = outfits > 1 ? `${c.base.name}, ${outfits} outfits` : c.base.name;
    return h("button", {
        type: "button",
        class: "focus-ring relative aspect-[4/5] overflow-hidden rounded-card bg-[#171a22] text-left cursor-pointer "
            + (active ? "ring-2 ring-accent" : "ring-1 ring-line hover:ring-line-strong"),
        style: `--rar:${rar}`,
        title: label, "aria-label": label, "aria-current": active ? "true" : "false",
        onclick: onSelect
    },
    h("span", { class: "absolute inset-0", style: "background:radial-gradient(120% 75% at 50% 18%, color-mix(in srgb, var(--rar) 26%, transparent), transparent 72%)" }),
    c.base.image === "" ? null : h("img", { src: portraitUrl(c.base.image), alt: "", loading: "lazy", decoding: "async", draggable: "false", class: "absolute inset-0 h-full w-full object-cover" }),
    h("span", { class: "absolute inset-x-0 bottom-0 h-[45%] bg-linear-to-t from-black/85 via-black/40 to-transparent" }),
    h("span", { class: "absolute inset-x-2 bottom-2.5 truncate text-[12px] font-medium leading-tight text-ink" }, c.base.name),
    h("span", { class: "absolute inset-x-0 bottom-0 h-[3px]", style: "background:var(--rar)" }),
    outfits > 1
        ? h("span", { class: "absolute right-1.5 top-1.5 flex h-5 bg-black/60 ring-1 ring-line items-center gap-1 rounded-full px-1.5 text-[10px] font-semibold text-ink" }, icon(Shirt, 11), String(outfits))
        : null);
}
