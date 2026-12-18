import type { LoadedModel, ViewerScene } from "../../scene/viewerScene";
import { captureViews, loadImage } from "./capture";
import { composeDesignSheet, composeGridSheet } from "./compose";
import type { SheetInfo } from "./draw";
import { makeTheme, tileBackground } from "./draw";
import type { SheetMode } from "./views";
import { DESIGN_SHEET_POSES, gridViews } from "./views";

export type { SheetMode } from "./views";

export interface SheetRequest {
    viewer: ViewerScene;
    model: LoadedModel;
    mode: SheetMode;
    info: Omit<SheetInfo, "elementIcon" | "weaponIcon">;
    /** Icon URLs on the upstream host ("" when the game has none). */
    elementIconUrl: string;
    weaponIconUrl: string;
    mobile: boolean;
    onProgress?: (done: number, total: number) => void;
}

export interface SheetResult {
    blob: Blob;
    fileName: string;
    width: number;
    height: number;
}

/** Icons are decoration: a missing one is left out instead of failing the sheet. */
async function iconOrNull(url: string): Promise<HTMLImageElement | null> {
    if (!url) return null;
    try {
        return await loadImage(url, true); // CORS image, so the canvas stays exportable
    } catch (err) {
        console.warn("[reference sheet] icon not loaded, drawn without it:", url, err);
        return null;
    }
}

function fileNameFor(info: SheetRequest["info"], mode: SheetMode): string {
    const base = [info.title, info.subtitle].filter(Boolean).join(" ");
    const safe = base.replace(/[\\/:*?"<>|]+/g, "").replace(/\s+/g, "_") || "model";
    return `${safe}_${mode === "design" ? "design_sheet" : `${mode}_views`}.png`;
}

/**
 * Reference sheet (SPEC §7): captures the current pose from fixed angles and composes one
 * labelled PNG. The live camera and scene are left exactly as they were.
 */
export async function generateReferenceSheet(req: SheetRequest): Promise<SheetResult> {
    const theme = makeTheme(req.info.dark, req.info.element, req.info.transparent);
    const poses = req.mode === "design" ? DESIGN_SHEET_POSES : gridViews(req.mode);
    const [images, elementIcon, weaponIcon] = await Promise.all([
        captureViews(req.viewer, req.model, poses, { background: tileBackground(theme), transparent: theme.transparent, mobile: req.mobile, onProgress: req.onProgress }),
        iconOrNull(req.elementIconUrl),
        iconOrNull(req.weaponIconUrl)
    ]);
    const info: SheetInfo = { ...req.info, elementIcon, weaponIcon };
    const canvas = req.mode === "design"
        ? composeDesignSheet(images, info, theme, req.mobile)
        : composeGridSheet(images, poses, info, theme, req.mobile);
    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, "image/png"));
    if (!blob) throw new Error("The sheet image could not be encoded (the device may be out of memory).");
    const result = { blob, fileName: fileNameFor(req.info, req.mode), width: canvas.width, height: canvas.height };
    // Free the big canvas right away (helps iOS, which keeps canvas memory until GC).
    canvas.width = 0;
    canvas.height = 0;
    return result;
}
