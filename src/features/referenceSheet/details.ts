/**
 * Phase 6 sheet details (D27): a strip with colour swatches and notes above the footer, and an
 * optional watermark repeated across the whole sheet (e.g. to send a preview before payment).
 */
import type { SheetInfo, Theme } from "./draw";
import { drawPanel, roundRect } from "./draw";

/** Height the details strip adds to a sheet (0 when there is nothing to show). */
export function detailsHeight(info: SheetInfo): number {
    return info.notes || info.colors.length > 0 ? 168 : 0;
}

const FONT = "'Segoe UI', system-ui, sans-serif";

/** Breaks text into lines that fit `maxW`, keeping explicit line breaks; at most `maxLines`. */
function wrap(g: CanvasRenderingContext2D, text: string, maxW: number, maxLines: number): string[] {
    const out: string[] = [];
    for (const para of text.split(/\r?\n/)) {
        // Thai and CJK have no spaces between words, so fall back to characters when a word is too wide.
        const words = para.split(/(\s+)/).filter(w => w.length > 0);
        let line = "";
        for (const word of words) {
            const tryLine = line + word;
            if (g.measureText(tryLine).width <= maxW) {
                line = tryLine;
                continue;
            }
            if (line.trim()) out.push(line.trimEnd());
            line = "";
            for (const ch of word.trimStart()) {
                if (g.measureText(line + ch).width > maxW && line) {
                    out.push(line);
                    line = "";
                }
                line += ch;
            }
        }
        out.push(line.trimEnd());
        if (out.length >= maxLines) break;
    }
    if (out.length > maxLines) out.length = maxLines;
    const total = text.replace(/\s+/g, "").length;
    const shown = out.join("").replace(/\s+/g, "").length;
    if (shown < total && out.length > 0) out[out.length - 1] = (out[out.length - 1] ?? "").replace(/.?$/, "…");
    return out;
}

/** Swatches (left) and notes (right) inside one panel at (x, y, w, h). */
export function drawDetails(g: CanvasRenderingContext2D, t: Theme, info: SheetInfo, x: number, y: number, w: number, h: number): void {
    drawPanel(g, t, x, y, w, h);
    const padX = 28;
    let left = x + padX;
    const labelY = y + 38;
    g.textBaseline = "alphabetic";
    g.textAlign = "left";

    if (info.colors.length > 0) {
        g.font = `700 18px ${FONT}`;
        g.fillStyle = t.sub;
        g.fillText("COLOURS", left, labelY);
        const size = 64;
        const gap = 18;
        info.colors.forEach((c, i) => {
            const sx = left + i * (size + gap);
            roundRect(g, sx, y + 54, size, size, 14);
            g.fillStyle = c;
            g.fill();
            g.strokeStyle = t.panelEdge;
            g.lineWidth = 2;
            g.stroke();
            g.font = `600 15px ${FONT}`;
            g.fillStyle = t.sub;
            g.textAlign = "center";
            g.fillText(c.toUpperCase(), sx + size / 2, y + 54 + size + 26);
            g.textAlign = "left";
        });
        left += info.colors.length * (size + gap) + 40;
    }

    if (info.notes) {
        g.font = `700 18px ${FONT}`;
        g.fillStyle = t.sub;
        g.fillText("NOTES", left, labelY);
        g.font = `500 24px ${FONT}`;
        g.fillStyle = t.fg;
        const lines = wrap(g, info.notes, x + w - padX - left, 3);
        lines.forEach((line, i) => g.fillText(line, left, y + 76 + i * 32));
    }
}

/** Faint text repeated diagonally over the whole sheet, models included. */
export function drawWatermark(g: CanvasRenderingContext2D, t: Theme, text: string, w: number, h: number): void {
    if (!text) return;
    g.save();
    g.font = `800 56px ${FONT}`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    // Dark text on light sheets, light text on dark ones; outlined so it shows on any model colour.
    g.globalAlpha = 0.16;
    g.fillStyle = t.fg;
    g.strokeStyle = t.transparent ? "rgba(255,255,255,0.9)" : t.bg;
    g.lineWidth = 3;
    g.translate(w / 2, h / 2);
    g.rotate(-Math.PI / 7);
    const stepX = Math.max(g.measureText(text).width + 160, 420);
    const stepY = 220;
    const reach = Math.hypot(w, h) / 2 + stepX;
    let row = 0;
    for (let yy = -reach; yy <= reach; yy += stepY, row++) {
        const shift = row % 2 === 0 ? 0 : stepX / 2;
        for (let xx = -reach; xx <= reach; xx += stepX) {
            g.strokeText(text, xx + shift, yy);
            g.fillText(text, xx + shift, yy);
        }
    }
    g.restore();
}
