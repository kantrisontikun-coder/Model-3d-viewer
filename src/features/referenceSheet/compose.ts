import { detailsHeight, drawDetails, drawWatermark } from "./details";
import type { SheetInfo, Theme } from "./draw";
import { drawBackground, drawCaption, drawContained, drawFooter, drawHeader, drawPanel } from "./draw";
import type { CapturePose } from "./views";
import { POSE_FACE, POSE_FRONT, POSES_DETAIL, POSES_FACE_EXTRA, POSES_TURNAROUND } from "./views";

/** Upstream renders the 2400-wide logical layout at 2× (SHEET_SCALE). */
const SHEET_SCALE = 2;
/** Safari (iOS/iPadOS) refuses canvases above ~16.7 million pixels; stay below with margin. */
const MAX_CANVAS_PIXELS = 16_000_000;
const MOBILE_MAX_SCALE = 1.5;

const W = 2400;
const PAD = 48;
const HEADER_H = 112;

function makeCanvas(w: number, h: number, mobile: boolean): { canvas: HTMLCanvasElement; g: CanvasRenderingContext2D } {
    const fit = Math.sqrt(MAX_CANVAS_PIXELS / (w * h));
    const scale = Math.min(SHEET_SCALE, fit, mobile ? MOBILE_MAX_SCALE : Infinity);
    const canvas = document.createElement("canvas");
    canvas.width = Math.floor(w * scale);
    canvas.height = Math.floor(h * scale);
    const g = canvas.getContext("2d");
    if (!g) throw new Error("This browser could not create the drawing surface for the sheet.");
    g.scale(scale, scale);
    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = "high";
    return { canvas, g };
}

type Images = ReadonlyMap<string, HTMLImageElement>;

/** Upstream Design Sheet layout, unchanged (referenceSheet.ts:556-690). */
export function composeDesignSheet(images: Images, info: SheetInfo, t: Theme, mobile: boolean): HTMLCanvasElement {
    // Layout uses the upstream height; the details strip (if any) is added below it.
    const H = 1880;
    const extra = detailsHeight(info);
    const { canvas, g } = makeCanvas(W, H + extra, mobile);
    drawBackground(g, t, W, H + extra);
    drawHeader(g, t, info, PAD, PAD, W - PAD * 2, HEADER_H);

    const bodyTop = PAD + HEADER_H + 28;
    const detailStripH = 360;
    const detailStripTop = H - PAD - 34 - detailStripH;
    const bodyBottom = detailStripTop - 28;
    const bodyH = bodyBottom - bodyTop;

    const heroW = 720;
    const faceColW = 520;
    const gap = 28;
    const stripW = W - PAD * 2 - heroW - faceColW - gap * 2;
    const heroX = PAD;
    const stripX = heroX + heroW + gap;
    const faceX = stripX + stripW + gap;

    // Hero: Front
    drawPanel(g, t, heroX, bodyTop, heroW, bodyH);
    drawContained(g, images.get(POSE_FRONT.key), heroX + 20, bodyTop + 20, heroW - 40, bodyH - 70);
    drawCaption(g, t, POSE_FRONT.label, heroX + heroW / 2, bodyBottom - 40);

    // Turnaround: 3 × 2
    const cellGap = 24;
    const cols = 3;
    const rows = Math.ceil(POSES_TURNAROUND.length / cols);
    const cellW = (stripW - cellGap * (cols - 1)) / cols;
    const cellH = (bodyH - cellGap * (rows - 1)) / rows;
    POSES_TURNAROUND.forEach((pose, i) => {
        const cx = stripX + (i % cols) * (cellW + cellGap);
        const cy = bodyTop + Math.floor(i / cols) * (cellH + cellGap);
        drawPanel(g, t, cx, cy, cellW, cellH);
        drawContained(g, images.get(pose.key), cx + 14, cy + 14, cellW - 28, cellH - 54);
        drawCaption(g, t, pose.label, cx + cellW / 2, cy + cellH - 32);
    });

    // Face column: big face, then 1/4 and 3/4 face
    const faceGap = 24;
    const faceMainH = Math.round(bodyH * 0.58);
    drawPanel(g, t, faceX, bodyTop, faceColW, faceMainH);
    drawContained(g, images.get(POSE_FACE.key), faceX + 18, bodyTop + 18, faceColW - 36, faceMainH - 60);
    drawCaption(g, t, POSE_FACE.label, faceX + faceColW / 2, bodyTop + faceMainH - 32);
    const faceSubTop = bodyTop + faceMainH + faceGap;
    const faceSubH = bodyBottom - faceSubTop;
    const faceSubW = (faceColW - faceGap) / 2;
    POSES_FACE_EXTRA.forEach((pose, i) => {
        const fx = faceX + i * (faceSubW + faceGap);
        drawPanel(g, t, fx, faceSubTop, faceSubW, faceSubH);
        drawContained(g, images.get(pose.key), fx + 12, faceSubTop + 12, faceSubW - 24, faceSubH - 50);
        drawCaption(g, t, pose.label, fx + faceSubW / 2, faceSubTop + faceSubH - 30);
    });

    // Detail strip
    const detailGap = 28;
    const detailW = (W - PAD * 2 - detailGap * (POSES_DETAIL.length - 1)) / POSES_DETAIL.length;
    POSES_DETAIL.forEach((pose, i) => {
        const dx = PAD + i * (detailW + detailGap);
        drawPanel(g, t, dx, detailStripTop, detailW, detailStripH);
        drawContained(g, images.get(pose.key), dx + 14, detailStripTop + 14, detailW - 28, detailStripH - 54);
        drawCaption(g, t, pose.label, dx + detailW / 2, detailStripTop + detailStripH - 32);
    });

    finish(g, t, info, H, extra);
    return canvas;
}

/** Details strip between the content (which ends at `contentH` − PAD − 34) and the footer, then the watermark. */
function finish(g: CanvasRenderingContext2D, t: Theme, info: SheetInfo, contentH: number, extra: number): void {
    if (extra > 0) drawDetails(g, t, info, PAD, contentH - PAD - 34 + 24, W - PAD * 2, extra - 24);
    drawFooter(g, t, info, PAD, W, contentH + extra);
    drawWatermark(g, t, info.watermark, W, contentH + extra);
}

/** 4 / 8 / 16 views: one row of 4, or rows of 4 (8 views) / 8 (16 views), same header and footer. */
export function composeGridSheet(images: Images, poses: readonly CapturePose[], info: SheetInfo, t: Theme, mobile: boolean): HTMLCanvasElement {
    const cols = poses.length <= 4 ? poses.length : poses.length === 8 ? 4 : 8;
    const rows = Math.ceil(poses.length / cols);
    const gap = 24;
    const captionH = poses.length > 8 ? 46 : 54;
    const cellW = (W - PAD * 2 - gap * (cols - 1)) / cols;
    const imageH = (cellW - 28) / (poses[0]?.aspect ?? 0.52);
    const cellH = imageH + 14 + captionH;
    const bodyTop = PAD + HEADER_H + 28;
    const H = Math.round(bodyTop + rows * cellH + (rows - 1) * gap + 34 + PAD);
    const extra = detailsHeight(info);

    const { canvas, g } = makeCanvas(W, H + extra, mobile);
    drawBackground(g, t, W, H + extra);
    drawHeader(g, t, info, PAD, PAD, W - PAD * 2, HEADER_H);
    poses.forEach((pose, i) => {
        const cx = PAD + (i % cols) * (cellW + gap);
        const cy = bodyTop + Math.floor(i / cols) * (cellH + gap);
        drawPanel(g, t, cx, cy, cellW, cellH);
        drawContained(g, images.get(pose.key), cx + 14, cy + 14, cellW - 28, imageH);
        drawCaption(g, t, pose.label, cx + cellW / 2, cy + cellH - captionH + 6, poses.length > 8 ? 20 : 24);
    });
    finish(g, t, info, H, extra);
    return canvas;
}
