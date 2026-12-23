import type { UpstreamEntry } from "./types";

/**
 * The upstream host. Character lists, models, portraits, UI art and backgrounds are read
 * live from here and never copied into this repo (SPEC §2.1, owner decision D4).
 */
export const UPSTREAM_BASE = "https://phoshco.github.io/";

/** URL of a file on the upstream per-game sites, e.g. "ww/WuWa/Lucielle.png". */
export function upstreamUrl(path: string): string {
    return UPSTREAM_BASE + path.replace(/^\/+/, "");
}

/** Picture of a character: upstream portraits are host paths, library pictures are data URLs; "" = none. */
export function portraitUrl(image: string): string {
    return image === "" || image.startsWith("data:") ? image : upstreamUrl(image);
}

/** URL of an asset of the original app (`res/...` in Phoshco/model-viewer). */
export function upstreamRes(path: string): string {
    return UPSTREAM_BASE + "model-viewer/" + path.replace(/^\/+/, "");
}

/** Unique key of one model: two outfits can share a folder with different PMX files (Furina). */
export function modelKey(e: Pick<UpstreamEntry, "directory" | "pmx">): string {
    return `${e.directory}/${e.pmx}`;
}
