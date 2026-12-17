/**
 * Outfit pictures stored on this device only (SPEC §4.3): IndexedDB, keyed by model (directory + PMX file).
 * Never uploaded. Every failure falls back to "no picture" (the portrait is shown instead).
 */
const DB_NAME = "mv-skin-icons";
const STORE = "icons";

let dbPromise: Promise<IDBDatabase | null> | null = null;

function openDb(): Promise<IDBDatabase | null> {
    dbPromise ??= new Promise(resolve => {
        try {
            const req = indexedDB.open(DB_NAME, 1);
            req.onupgradeneeded = (): void => { req.result.createObjectStore(STORE); };
            req.onsuccess = (): void => resolve(req.result);
            req.onerror = (): void => {
                console.warn("[skin icons] IndexedDB unavailable:", req.error);
                resolve(null);
            };
        } catch (err) {
            console.warn("[skin icons] IndexedDB unavailable:", err); // e.g. private mode
            resolve(null);
        }
    });
    return dbPromise;
}

/** Pictures for the given model keys (missing ones are left out). */
export async function loadSkinIcons(keys: readonly string[]): Promise<Record<string, string>> {
    const db = await openDb();
    if (!db) return {};
    return new Promise(resolve => {
        const out: Record<string, string> = {};
        const tx = db.transaction(STORE, "readonly");
        const store = tx.objectStore(STORE);
        for (const key of keys) {
            const req = store.get(key);
            req.onsuccess = (): void => { if (typeof req.result === "string") out[key] = req.result; };
        }
        tx.oncomplete = (): void => resolve(out);
        tx.onerror = (): void => {
            console.warn("[skin icons] read failed:", tx.error);
            resolve(out);
        };
    });
}

export async function saveSkinIcon(key: string, dataUrl: string): Promise<void> {
    const db = await openDb();
    if (!db) return;
    await new Promise<void>(resolve => {
        const tx = db.transaction(STORE, "readwrite");
        tx.objectStore(STORE).put(dataUrl, key);
        tx.oncomplete = (): void => resolve();
        tx.onerror = (): void => {
            console.warn("[skin icons] write failed:", tx.error); // e.g. storage full: picture just isn't kept
            resolve();
        };
    });
}
