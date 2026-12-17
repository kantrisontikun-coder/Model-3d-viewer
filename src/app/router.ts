import { toSlug } from "../shared/slug";

/** Hash routes: "#/<character>[/<outfit>]" (SPEC §4.5). */
export interface Route {
    character: string;
    outfit: string;
}

export function parseHash(hash: string = window.location.hash): Route {
    const parts = hash.replace(/^#\/?/, "").split("/").filter(Boolean);
    return { character: decodeURIComponent(parts[0] ?? ""), outfit: decodeURIComponent(parts[1] ?? "") };
}

/** Updates the address bar without adding history entries or firing our own hashchange. */
export function writeHash(characterName: string, outfitLabel: string | null): void {
    const path = "#/" + toSlug(characterName) + (outfitLabel ? "/" + toSlug(outfitLabel) : "");
    if (window.location.hash !== path) {
        history.replaceState(null, "", path);
    }
}

/** Removes the character link (a local model has no shareable link). */
export function clearHash(): void {
    if (window.location.hash) history.replaceState(null, "", window.location.pathname + window.location.search);
}
