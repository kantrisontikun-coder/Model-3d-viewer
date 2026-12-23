import type { BlobCache } from "./libraryFiles";

const CACHE = "mv-library-v1";
const urlOf = (sha: string): string => `https://library.invalid/${sha}`; // only a cache key, never requested

/**
 * Library files kept on this device with the browser's Cache API. Every failure (private mode,
 * storage full) only means the file is downloaded again next time.
 */
export const browserBlobCache: BlobCache = {
    async get(sha) {
        try {
            const hit = await (await caches.open(CACHE)).match(urlOf(sha));
            return hit ? new Uint8Array(await hit.arrayBuffer()) : null;
        } catch (err) {
            console.warn("[library] device storage unavailable:", err);
            return null;
        }
    },
    async put(sha, bytes) {
        try {
            await (await caches.open(CACHE)).put(urlOf(sha), new Response(bytes as BodyInit));
        } catch (err) {
            console.warn("[library] file not kept on this device:", err);
        }
    }
};

/** Deletes every kept library file from this device. */
export async function clearBlobCache(): Promise<void> {
    try {
        await caches.delete(CACHE);
    } catch (err) {
        console.warn("[library] device storage could not be cleared:", err);
    }
}
