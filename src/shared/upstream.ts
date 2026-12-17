/**
 * The upstream host. Character lists, models, portraits, UI art and backgrounds are read
 * live from here and never copied into this repo (SPEC §2.1, owner decision D4).
 */
export const UPSTREAM_BASE = "https://phoshco.github.io/";

/** URL of a file on the upstream per-game sites, e.g. "ww/WuWa/Lucielle.png". */
export function upstreamUrl(path: string): string {
    return UPSTREAM_BASE + path.replace(/^\/+/, "");
}

/** URL of an asset of the original app (`res/...` in Phoshco/model-viewer). */
export function upstreamRes(path: string): string {
    return UPSTREAM_BASE + "model-viewer/" + path.replace(/^\/+/, "");
}
