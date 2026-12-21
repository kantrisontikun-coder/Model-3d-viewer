import { BRAND_ACCENT, BRAND_NAME } from "../../shared/brand";

/**
 * Canvas drawing helpers for the reference sheet, ported from upstream referenceSheet.ts:290-495.
 * Upstream always used its light theme; the dark theme is new (SPEC §7: follows light/dark).
 */
export interface Theme {
    bg: string;
    panelEdge: string;
    grid: string;
    fg: string;
    sub: string;
    accent: string;
    tileBg1: string;
    tileBg2: string;
    chip: string;
    link: string;
    vignette: string;
    /** Cutout background (D24): no page or panel fills, the PNG stays transparent around the model. */
    transparent: boolean;
}

/** Element accent colours (upstream ELEMENT_COLORS). */
const ELEMENT_COLORS: Record<string, string> = {
    Pyro: "#ff7a4d", Hydro: "#4fc3f7", Anemo: "#74e0c0", Electro: "#c07af0",
    Dendro: "#9bd44a", Cryo: "#a5e8ff", Geo: "#f6c445", HSR: "#8f7bff", Universal: BRAND_ACCENT
};

export function makeTheme(dark: boolean, element: string, transparent = false): Theme {
    const accent = ELEMENT_COLORS[element] ?? BRAND_ACCENT;
    // Transparent sheets use the light theme's dark text: it stays readable on white artboards.
    const base: Omit<Theme, "transparent"> = dark && !transparent
        ? { bg: "#16171b", panelEdge: "rgba(255,255,255,0.10)", grid: "rgba(255,255,255,0.05)", fg: "#f1f1f4", sub: "#a2a2ac",
            accent, tileBg1: "#2a2c33", tileBg2: "#1f2026", chip: "#3d3f49", link: "#7fb2ff", vignette: "rgba(0,0,0,0.25)" }
        // Upstream values (referenceSheet.ts:544-552).
        : { bg: "#ececef", panelEdge: "rgba(0,0,0,0.10)", grid: "rgba(0,0,0,0.05)", fg: "#1a1a1f", sub: "#6a6a72",
            accent, tileBg1: "#ffffff", tileBg2: "#e9e9ee", chip: "#4a4a55", link: "#2b6cb0", vignette: "rgba(0,0,0,0.06)" };
    return { ...base, transparent };
}

/** Plain colour captured behind the model: the middle of the tile gradient (0–1 RGB). */
export function tileBackground(t: Theme): [number, number, number] {
    const hex = (s: string): number[] => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16));
    const a = hex(t.tileBg1);
    const b = hex(t.tileBg2);
    return [0, 1, 2].map(i => ((a[i] ?? 0) + (b[i] ?? 0)) / 2 / 255) as [number, number, number];
}

export function roundRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
    const rr = Math.min(r, w / 2, h / 2);
    g.beginPath();
    g.moveTo(x + rr, y);
    g.arcTo(x + w, y, x + w, y + h, rr);
    g.arcTo(x + w, y + h, x, y + h, rr);
    g.arcTo(x, y + h, x, y, rr);
    g.arcTo(x, y, x + w, y, rr);
    g.closePath();
}

export function drawBackground(g: CanvasRenderingContext2D, t: Theme, w: number, h: number): void {
    if (t.transparent) return;
    g.fillStyle = t.bg;
    g.fillRect(0, 0, w, h);
    const vg = g.createRadialGradient(w / 2, h / 2, h * 0.2, w / 2, h / 2, h * 0.8);
    vg.addColorStop(0, "rgba(0,0,0,0)");
    vg.addColorStop(1, t.vignette);
    g.fillStyle = vg;
    g.fillRect(0, 0, w, h);
}

/** Rounded panel with a vertical gradient, soft shadow, edge and faint blueprint grid. */
export function drawPanel(g: CanvasRenderingContext2D, t: Theme, x: number, y: number, w: number, h: number): void {
    if (t.transparent) return;
    const grad = g.createLinearGradient(0, y, 0, y + h);
    grad.addColorStop(0, t.tileBg1);
    grad.addColorStop(1, t.tileBg2);
    g.save();
    g.shadowColor = "rgba(0,0,0,0.35)";
    g.shadowBlur = 22;
    g.shadowOffsetY = 8;
    roundRect(g, x, y, w, h, 18);
    g.fillStyle = grad;
    g.fill();
    g.restore();
    roundRect(g, x + 0.5, y + 0.5, w - 1, h - 1, 18);
    g.strokeStyle = t.panelEdge;
    g.lineWidth = 1.5;
    g.stroke();

    g.save();
    roundRect(g, x, y, w, h, 18);
    g.clip();
    g.strokeStyle = t.grid;
    g.lineWidth = 1;
    const step = 44;
    g.beginPath();
    for (let gx = x + step; gx < x + w; gx += step) { g.moveTo(gx, y); g.lineTo(gx, y + h); }
    for (let gy = y + step; gy < y + h; gy += step) { g.moveTo(x, gy); g.lineTo(x + w, gy); }
    g.stroke();
    g.restore();
}

/** Draws an image letterboxed inside a box. Tiles are captured on the tile colour, so they blend in. */
export function drawContained(g: CanvasRenderingContext2D, img: HTMLImageElement | undefined, x: number, y: number, w: number, h: number): void {
    if (!img) return;
    const scale = Math.min(w / img.width, h / img.height);
    const dw = img.width * scale;
    const dh = img.height * scale;
    g.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
}

/** View label centred under a tile (upstream drawCaption). */
export function drawCaption(g: CanvasRenderingContext2D, t: Theme, text: string, cx: number, y: number, size = 24): void {
    g.save();
    g.font = `700 ${size}px 'Segoe UI', system-ui, sans-serif`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.shadowColor = "rgba(0,0,0,0.18)";
    g.shadowBlur = 6;
    g.shadowOffsetY = 1;
    g.fillStyle = t.fg;
    g.fillText(text, cx, y + 16);
    g.restore();
}

function drawInfoChip(g: CanvasRenderingContext2D, t: Theme, icon: HTMLImageElement | null, label: string, x: number, yMid: number): number {
    const h = 40;
    const iconSz = 30;
    g.font = "600 22px 'Segoe UI', system-ui, sans-serif";
    const textW = g.measureText(label).width;
    const leftPad = icon ? 12 : 16;
    const w = leftPad + (icon ? iconSz + 10 : 0) + textW + 16;
    roundRect(g, x, yMid - h / 2, w, h, h / 2);
    g.fillStyle = t.chip;
    g.fill();
    g.strokeStyle = "rgba(0,0,0,0.18)";
    g.lineWidth = 1;
    g.stroke();
    let cx = x + leftPad;
    if (icon) {
        g.drawImage(icon, cx, yMid - iconSz / 2, iconSz, iconSz);
        cx += iconSz + 10;
    }
    g.fillStyle = "#f4f4f6";
    g.textAlign = "left";
    g.textBaseline = "middle";
    g.fillText(label, cx, yMid + 1);
    return w;
}

export interface SheetInfo {
    /** Character name, plus the outfit when it is not the default one. */
    title: string;
    subtitle: string;
    element: string;
    weaponType: string;
    rarity: number;
    elementIcon: HTMLImageElement | null;
    weaponIcon: HTMLImageElement | null;
    /** Game name shown on the right of the header. */
    game: string;
    /** Link to this model in the viewer (footer). */
    link: string;
    dark: boolean;
    /** Cutout background: transparent PNG (D24). */
    transparent: boolean;
    /** Phase 6 details: free text and palette in a strip above the footer, watermark over everything. */
    notes: string;
    colors: readonly string[];
    watermark: string;
}

/** Header: accent bar, name, info chips, game name (upstream drawHeader without the QR code). */
export function drawHeader(g: CanvasRenderingContext2D, t: Theme, info: SheetInfo, x: number, y: number, w: number, h: number): void {
    roundRect(g, x, y + 6, 8, h - 12, 4);
    g.fillStyle = t.accent;
    g.fill();

    const textX = x + 28;
    g.textAlign = "left";
    g.textBaseline = "alphabetic";
    g.fillStyle = t.fg;
    g.font = "800 58px 'Segoe UI', system-ui, sans-serif";
    const name = (info.title || "Reference Sheet").toUpperCase();
    g.fillText(name, textX, y + 54);
    if (info.subtitle) {
        const nameW = g.measureText(name).width;
        g.font = "700 30px 'Segoe UI', system-ui, sans-serif";
        g.fillStyle = t.sub;
        g.fillText(`· ${info.subtitle.toUpperCase()}`, textX + nameW + 18, y + 52);
    }

    const chipY = y + 88;
    let mx = textX;
    if (info.element) mx += drawInfoChip(g, t, info.elementIcon, info.element, mx, chipY) + 12;
    if (info.weaponType && info.weaponType !== "Others") mx += drawInfoChip(g, t, info.weaponIcon, info.weaponType, mx, chipY) + 12;
    if (info.rarity > 0) drawInfoChip(g, t, null, "★".repeat(Math.min(info.rarity, 5)), mx, chipY);

    if (info.game) {
        g.font = "700 30px 'Segoe UI', system-ui, sans-serif";
        g.fillStyle = t.sub;
        g.textAlign = "right";
        g.textBaseline = "middle";
        g.fillText(info.game.toUpperCase(), x + w, y + h / 2);
    }
    g.textAlign = "left";
    g.textBaseline = "alphabetic";

    g.strokeStyle = t.panelEdge;
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(x, y + h + 8);
    g.lineTo(x + w, y + h + 8);
    g.stroke();
}

/** Footer: credit + model link (left), timestamp (right) — upstream footer, with our credit line. */
export function drawFooter(g: CanvasRenderingContext2D, t: Theme, info: SheetInfo, pad: number, w: number, h: number): void {
    const y = h - pad + 6;
    g.textBaseline = "alphabetic";
    g.textAlign = "left";
    g.fillStyle = t.sub;
    g.font = "500 18px 'Segoe UI', system-ui, sans-serif";
    const credit = `Made with ${BRAND_NAME}`;
    g.fillText(credit, pad, y);
    if (info.link) {
        const creditW = g.measureText(credit).width;
        g.fillText("•", pad + creditW + 12, y);
        g.fillStyle = t.link;
        g.font = "600 18px 'Segoe UI', system-ui, sans-serif";
        g.fillText(info.link, pad + creditW + 30, y);
    }
    g.fillStyle = t.sub;
    g.font = "500 18px 'Segoe UI', system-ui, sans-serif";
    g.textAlign = "right";
    g.fillText(new Date().toLocaleString(), w - pad, y);
}
