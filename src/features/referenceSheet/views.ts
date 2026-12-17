import type { SheetMode } from "../../shared/sheetModes";

export type { SheetMode } from "../../shared/sheetModes";

/**
 * Camera views for the reference sheet (SPEC §7). Upstream values: referenceSheet.ts:25-80.
 *
 * `alpha` / `beta` are ABSOLUTE ArcRotateCamera angles, so "Front" is always the model's
 * front whatever the live camera is doing. The model faces -Z, so alpha = -π/2 is the front.
 */
export interface CapturePose {
    key: string;
    label: string;
    alpha: number;
    beta: number;
    /** full = whole body; face/head = head shot; feet = footwear; mid = upper body detail. */
    frame: "full" | "face" | "head" | "feet" | "mid";
    /** Tile aspect (width / height). */
    aspect: number;
}

const HALF_PI = Math.PI / 2;
const FULL_ASPECT = 0.52;

// ── Design Sheet (upstream, unchanged) ──────────────────────────────────────
export const POSE_FRONT: CapturePose = { key: "front", label: "Front", alpha: -HALF_PI, beta: HALF_PI, frame: "full", aspect: FULL_ASPECT };
export const POSE_FACE: CapturePose = { key: "face", label: "Face", alpha: -HALF_PI, beta: HALF_PI, frame: "face", aspect: 0.62 };
export const POSES_FACE_EXTRA: readonly CapturePose[] = [
    { key: "face14", label: "1/4 Face", alpha: -HALF_PI - Math.PI / 8, beta: HALF_PI, frame: "face", aspect: 0.62 },
    { key: "face34", label: "3/4 Face", alpha: -HALF_PI + Math.PI / 5, beta: HALF_PI, frame: "face", aspect: 0.62 }
];
export const POSES_TURNAROUND: readonly CapturePose[] = [
    { key: "front34", label: "3/4 Front", alpha: -HALF_PI - Math.PI / 5, beta: HALF_PI, frame: "full", aspect: FULL_ASPECT },
    { key: "front14", label: "1/4 Front", alpha: -HALF_PI + Math.PI / 8, beta: HALF_PI, frame: "full", aspect: FULL_ASPECT },
    { key: "side", label: "Side", alpha: -Math.PI, beta: HALF_PI, frame: "full", aspect: FULL_ASPECT },
    { key: "back34", label: "3/4 Back", alpha: HALF_PI - Math.PI / 5, beta: HALF_PI, frame: "full", aspect: FULL_ASPECT },
    { key: "back14", label: "1/4 Back", alpha: HALF_PI + Math.PI / 8, beta: HALF_PI, frame: "full", aspect: FULL_ASPECT },
    { key: "back", label: "Back", alpha: HALF_PI, beta: HALF_PI, frame: "full", aspect: FULL_ASPECT }
];
export const POSES_DETAIL: readonly CapturePose[] = [
    { key: "feet", label: "Footwear", alpha: -HALF_PI - Math.PI / 5, beta: HALF_PI, frame: "feet", aspect: 1 },
    { key: "frontDetail", label: "Front Detail", alpha: -HALF_PI + Math.PI / 5, beta: HALF_PI, frame: "mid", aspect: 0.72 },
    { key: "frontDetail34", label: "3/4 Front Detail", alpha: -HALF_PI - Math.PI / 5, beta: HALF_PI, frame: "mid", aspect: 0.72 },
    { key: "backDetail", label: "Back Detail", alpha: HALF_PI + Math.PI / 5, beta: HALF_PI, frame: "mid", aspect: 0.72 },
    { key: "backDetail34", label: "3/4 Back Detail", alpha: HALF_PI - Math.PI / 5, beta: HALF_PI, frame: "mid", aspect: 0.72 },
    { key: "headBack", label: "Back of Head", alpha: HALF_PI, beta: HALF_PI, frame: "head", aspect: 1 }
];
export const DESIGN_SHEET_POSES: readonly CapturePose[] = [POSE_FRONT, ...POSES_TURNAROUND, POSE_FACE, ...POSES_FACE_EXTRA, ...POSES_DETAIL];

// ── 4 / 8 / 16 views (new) ──────────────────────────────────────────────────

/** Named directions; other angles are labelled in degrees (0° = front, turning to the model's left). */
const NAMED: Record<string, string> = { "0": "Front", "90": "Side", "180": "Back", "270": "Other Side" };

/** Full-body view `deg` degrees around the model (same direction as upstream's "Side" at -π). */
function aroundView(deg: number): CapturePose {
    const label = NAMED[String(deg)] ?? `${deg}°`;
    return { key: `deg${deg}`, label, alpha: -HALF_PI - deg * Math.PI / 180, beta: HALF_PI, frame: "full", aspect: FULL_ASPECT };
}

/** Views for a grid mode; the 4-view mode uses upstream's Front, 3/4 Front, Side and Back. */
export function gridViews(mode: Exclude<SheetMode, "design">): CapturePose[] {
    if (mode === "4") {
        const front34 = POSES_TURNAROUND[0];
        const side = POSES_TURNAROUND[2];
        const back = POSES_TURNAROUND[5];
        return [POSE_FRONT, ...(front34 ? [front34] : []), ...(side ? [side] : []), ...(back ? [back] : [])];
    }
    const count = mode === "8" ? 8 : 16;
    return Array.from({ length: count }, (_, i) => aroundView(Math.round(i * 360 / count * 10) / 10));
}
