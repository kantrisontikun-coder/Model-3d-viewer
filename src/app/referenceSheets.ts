import type { SheetMode } from "../shared/sheetModes";
import type { ViewerScene } from "../scene/viewerScene";
import { FILTERS } from "../shared/gameFilters";
import type { GameId } from "../shared/types";
import { GAME_IDS } from "../shared/types";
import { upstreamRes } from "../shared/upstream";
import { loadSheetWatermark, saveSheetWatermark } from "./settings";
import type { AppState, SheetDetails, SheetResultInfo } from "./state";
import type { Store } from "./store";
import type { Toaster } from "./toaster";

/** Upstream header game names (sceneBuilder.ts:2079-2086). */
const GAME_NAMES: Record<GameId, string> = {
    Genshin: "Genshin Impact", HSR: "Honkai: Star Rail", ZZZ: "Zenless Zone Zero",
    WuWa: "Wuthering Waves", HNA: "Honkai: Nexus Anima", NTE: "Neverness to Everness",
    HI3: "Honkai Impact 3rd", Ananta: "Ananta"
};

const isGame = (g: string): g is GameId => (GAME_IDS as readonly string[]).includes(g);

/**
 * 🖼 Reference sheet flow (SPEC §7): chooser → capture with progress → preview with Save / Share.
 * Sharing happens from the preview's button, i.e. a fresh tap: browsers refuse `navigator.share`
 * when it is not triggered by the user, and capturing takes longer than that permission lasts.
 */
export class ReferenceSheets {
    private _blob: Blob | null = null;

    public constructor(
        private readonly _viewer: ViewerScene,
        private readonly _store: Store<AppState>,
        private readonly _toaster: Toaster,
        private readonly _mobile: boolean
    ) {
        this._store.set({ sheetDetails: { ...this._store.get().sheetDetails, watermark: loadSheetWatermark() } });
    }

    /** The details that apply to the shown model (title, notes and colours of another model are dropped). */
    public details(): SheetDetails {
        const s = this._store.get();
        const key = s.current?.character.key ?? "";
        const d = s.sheetDetails;
        return d.forKey === key ? d : { forKey: key, title: "", notes: "", colors: [], watermark: d.watermark };
    }

    public setDetails(patch: Partial<Omit<SheetDetails, "forKey">>): void {
        const next: SheetDetails = { ...this.details(), ...patch };
        next.title = next.title.slice(0, 80);
        next.notes = next.notes.slice(0, 400);
        next.colors = next.colors.filter(c => /^#[0-9a-f]{6}$/i.test(c)).slice(0, 8);
        next.watermark = next.watermark.slice(0, 60);
        if (patch.watermark !== undefined) saveSheetWatermark(next.watermark);
        this._store.set({ sheetDetails: next });
    }

    public close(): void {
        const r = this._store.get().sheet.result;
        if (r) URL.revokeObjectURL(r.url);
        this._blob = null;
        this._patch({ result: null });
    }

    public async create(mode: SheetMode): Promise<void> {
        const s = this._store.get();
        const model = this._viewer.model;
        const cur = s.current;
        if (!model || !cur || s.sheet.busy) return;
        this.close();
        const outfit = cur.character.outfits[cur.outfitIndex] ?? cur.character.outfits[0];
        const entry = outfit?.entry ?? cur.character.base;
        const game = cur.character.game;
        const filters = isGame(game) ? FILTERS[game] : null;
        const elementIcon = filters?.element.find(f => f.value === entry.element)?.icon;
        const weaponIcon = filters?.weapon.find(f => f.value === entry.weaponType)?.icon;
        const details = this.details();
        this._patch({ busy: true, done: 0, total: 0 });
        try {
            // Loaded on first use (keeps the start-up download small).
            const { generateReferenceSheet } = await import("../features/referenceSheet");
            const res = await generateReferenceSheet({
                viewer: this._viewer,
                model,
                mode,
                info: {
                    title: details.title.trim() || cur.character.base.name,
                    subtitle: outfit && !outfit.isDefault ? outfit.label : "",
                    element: entry.element,
                    weaponType: entry.weaponType,
                    rarity: entry.rarity,
                    game: isGame(game) ? GAME_NAMES[game] : "",
                    link: window.location.href,
                    dark: s.darkMode,
                    transparent: s.backdrop === "cutout",
                    notes: details.notes.trim(),
                    colors: details.colors,
                    watermark: details.watermark.trim()
                },
                elementIconUrl: elementIcon ? upstreamRes(elementIcon) : "",
                weaponIconUrl: weaponIcon ? upstreamRes(weaponIcon) : "",
                mobile: this._mobile,
                onProgress: (done, total) => this._patch({ done, total })
            });
            this._blob = res.blob;
            const file = new File([res.blob], res.fileName, { type: "image/png" });
            const result: SheetResultInfo = {
                url: URL.createObjectURL(res.blob),
                fileName: res.fileName,
                width: res.width,
                height: res.height,
                canShare: typeof navigator.canShare === "function" && navigator.canShare({ files: [file] })
            };
            this._patch({ busy: false, result });
        } catch (err) {
            console.error("Reference sheet failed:", err);
            this._patch({ busy: false });
            const reason = err instanceof Error ? err.message : String(err);
            this._toaster.show("error", `Couldn't create the reference sheet. ${reason}`, { label: "Retry", run: () => void this.create(mode) });
        }
    }

    /** Download (desktop) / save prompt (mobile browsers). */
    public save(): void {
        const r = this._store.get().sheet.result;
        if (!r) return;
        const a = document.createElement("a");
        a.href = r.url;
        a.download = r.fileName;
        document.body.append(a);
        a.click();
        a.remove();
    }

    /** Share sheet on phones (Web Share API with a file), else falls back to saving. */
    public async share(): Promise<void> {
        const r = this._store.get().sheet.result;
        if (!r || !this._blob) return;
        if (!r.canShare) {
            this.save();
            return;
        }
        try {
            await navigator.share({ files: [new File([this._blob], r.fileName, { type: "image/png" })], title: r.fileName });
        } catch (err) {
            if (err instanceof DOMException && err.name === "AbortError") return; // user closed the share sheet
            console.warn("Share failed, saving instead:", err);
            this._toaster.show("warning", "Sharing didn't work here — the image is being saved instead.");
            this.save();
        }
    }

    private _patch(p: Partial<AppState["sheet"]>): void {
        this._store.set({ sheet: { ...this._store.get().sheet, ...p } });
    }
}
