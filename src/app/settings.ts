import { CLASSIC_SETTINGS, sanitizeSettings } from "../shared/renderSettings";
import type { RenderSettings } from "../shared/renderSettings";
import type { Backdrop } from "../shared/types";

const DEVICE_KEY = "mv.renderTweaks.v1";

/** User tweaks from the light panel, stored on this device only (SPEC §5). */
export function loadDeviceTweaks(): Partial<RenderSettings> {
    try {
        const raw = localStorage.getItem(DEVICE_KEY);
        if (!raw) return {};
        return sanitizeSettings(JSON.parse(raw), m => console.warn("[settings]", m), "device");
    } catch {
        return {}; // reason: storage disabled (private mode) or corrupt JSON — fall back to defaults
    }
}

export function saveDeviceTweaks(t: Partial<RenderSettings>): void {
    try {
        localStorage.setItem(DEVICE_KEY, JSON.stringify(t));
    } catch {
        // reason: storage full/disabled; tweaks then only last for this visit
    }
}

/** Settings chain classic → model override → device tweaks (SPEC §3.2). */
export function resolveSettings(modelOverride: Partial<RenderSettings> | undefined, device: Partial<RenderSettings>): RenderSettings {
    return { ...CLASSIC_SETTINGS, ...(modelOverride ?? {}), ...device };
}

const LIBRARY_KEY = "mv.libraryKey.v1";

/** Key to the private model library (SPEC §13): stays in this browser, never in the site's files. */
export function loadLibraryKey(): string {
    try {
        return localStorage.getItem(LIBRARY_KEY) ?? "";
    } catch {
        return ""; // reason: storage disabled — the library is simply not connected
    }
}

/** "" forgets the key. Returns false when this browser can't keep it. */
export function saveLibraryKey(key: string): boolean {
    try {
        if (key) localStorage.setItem(LIBRARY_KEY, key);
        else localStorage.removeItem(LIBRARY_KEY);
        return true;
    } catch {
        return false;
    }
}

const HINT_KEY = "mv.cameraHintSeen.v1";

/** True only on the first visit on this device (one-time camera hint, SPEC §12.4). */
export function takeFirstVisitHint(): boolean {
    try {
        if (localStorage.getItem(HINT_KEY) === "1") return false;
        localStorage.setItem(HINT_KEY, "1");
        return true;
    } catch {
        return false; // reason: storage disabled — better no hint than the hint on every visit
    }
}

const BACKDROP_KEY = "mv.backdrop.v1";
const BACKDROPS: readonly Backdrop[] = ["stage", "hoyo-dark", "hoyo-light", "studio-dark", "studio-light", "cutout"];

/** Background choice (SPEC §12.3), stored on this device only. */
/** Our own plain studio look by default; the element stage of the fan gallery is one choice away. */
const DEFAULT_BACKDROP: Backdrop = "studio-dark";

export function loadBackdrop(): Backdrop {
    try {
        const v = localStorage.getItem(BACKDROP_KEY);
        return BACKDROPS.find(b => b === v) ?? DEFAULT_BACKDROP;
    } catch {
        return DEFAULT_BACKDROP; // reason: storage disabled
    }
}

export function saveBackdrop(b: Backdrop): void {
    try {
        localStorage.setItem(BACKDROP_KEY, b);
    } catch {
        // reason: storage full/disabled; the choice then only lasts for this visit
    }
}

const HQ_KEY = "mv.highQuality.v1";

/** "High quality" switch (SPEC §3.6), stored on this device only. */
export function loadHighQuality(): boolean {
    try {
        return localStorage.getItem(HQ_KEY) === "1";
    } catch {
        return false; // reason: storage disabled — default is automatic quality
    }
}

export function saveHighQuality(on: boolean): void {
    try {
        localStorage.setItem(HQ_KEY, on ? "1" : "0");
    } catch {
        // reason: storage full/disabled; the switch then only lasts for this visit
    }
}

const WATERMARK_KEY = "mv.sheetWatermark.v1";

/** Reference-sheet watermark text (Phase 6), stored on this device only. */
export function loadSheetWatermark(): string {
    try {
        return (localStorage.getItem(WATERMARK_KEY) ?? "").slice(0, 60);
    } catch {
        return ""; // reason: storage disabled — no watermark is the default
    }
}

export function saveSheetWatermark(text: string): void {
    try {
        localStorage.setItem(WATERMARK_KEY, text);
    } catch {
        // reason: storage full/disabled; the watermark then only lasts for this visit
    }
}
