import { CLASSIC_SETTINGS, sanitizeSettings } from "../shared/renderSettings";
import type { RenderSettings } from "../shared/renderSettings";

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
