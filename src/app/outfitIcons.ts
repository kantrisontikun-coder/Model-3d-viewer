import { captureFace } from "../scene/snapshot";
import type { ViewerScene } from "../scene/viewerScene";
import type { Character, UpstreamEntry } from "../shared/types";
import { modelKey } from "../shared/upstream";
import { loadSkinIcons, saveSkinIcon } from "./skinIcons";
import type { AppState } from "./state";
import type { Store } from "./store";

/** Wait after the model appears so textures and shaders are ready before the picture. */
const SETTLE_MS = 1200;

/**
 * Outfit strip pictures (SPEC §4.3): loads the saved pictures for the character's outfits and,
 * the first time an outfit is shown, takes its picture. `isCurrent` turns false when the user
 * has switched to another model meanwhile.
 */
export async function refreshOutfitIcons(store: Store<AppState>, viewer: ViewerScene, character: Character, entry: UpstreamEntry, isCurrent: () => boolean): Promise<void> {
    if (character.outfits.length < 2) {
        store.set({ outfitIcons: {} });
        return;
    }
    const key = modelKey(entry);
    const icons = await loadSkinIcons(character.outfits.map(o => modelKey(o.entry)));
    if (!isCurrent()) return;
    store.set({ outfitIcons: icons });
    if (icons[key]) return;

    await new Promise(r => setTimeout(r, SETTLE_MS));
    const model = viewer.model;
    if (!isCurrent() || !model) return;
    try {
        const url = await captureFace(viewer.scene, model);
        await saveSkinIcon(key, url);
        if (isCurrent()) store.set({ outfitIcons: { ...store.get().outfitIcons, [key]: url } });
    } catch (err) {
        console.warn("[skin icons] picture failed (the portrait is shown instead):", err);
    }
}
