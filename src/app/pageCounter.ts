/**
 * Privacy-friendly visit counter (owner decision D26, ADR 0003).
 *
 * Off unless the build sets `VITE_GOATCOUNTER_URL` (e.g. `https://<code>.goatcounter.com/count`).
 * GoatCounter sets no cookies and stores no personal data; it only counts page views, so the
 * owner can see how many people use the site and which characters they open.
 * Hash links (`#/hutao`) count as separate pages; private library models all count as "library".
 */
import { isLibraryLink } from "../shared/librarySetup";
import { parseHash } from "./router";

interface GoatCounter {
    count?: (vars: { path: string; title?: string; event?: boolean }) => void;
    path?: (p: string) => string;
    no_onload?: boolean;
}

declare global {
    interface Window {
        goatcounter?: GoatCounter;
    }
}

const SCRIPT_SRC = "https://gc.zgo.at/count.js";

/** Path sent for an address: the hash route is the interesting part of a link. */
export function countedPath(pathname: string, hash: string): string {
    // What the owner keeps in the private library is nobody else's business (SPEC §13).
    return pathname + (isLibraryLink(parseHash(hash).character) ? "#/library" : hash);
}

function currentPath(): string {
    return countedPath(location.pathname, location.hash);
}

export function startPageCounter(endpoint: string | undefined = import.meta.env.VITE_GOATCOUNTER_URL as string | undefined): boolean {
    if (!endpoint || !/^https:\/\/[a-z0-9-]+\.goatcounter\.com\/count$/.test(endpoint)) return false;
    // Do not count local development or previews.
    if (location.hostname === "localhost" || location.hostname === "127.0.0.1") return false;

    window.goatcounter = { ...window.goatcounter, path: () => currentPath() };
    const script = document.createElement("script");
    script.async = true;
    script.src = SCRIPT_SRC;
    script.dataset.goatcounter = endpoint;
    // A blocked counter (ad blocker, offline) must never break the viewer, so errors are ignored.
    script.addEventListener("error", () => console.info("Visit counter blocked or offline; the viewer is unaffected."));
    document.head.appendChild(script);

    window.addEventListener("hashchange", () => {
        window.goatcounter?.count?.({ path: currentPath() });
    });
    return true;
}
