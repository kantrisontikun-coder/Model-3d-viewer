import type { RenderSettings } from "../shared/renderSettings";
import { CLASSIC_SETTINGS, LIGHT_PRESETS, sanitizeSettings } from "../shared/renderSettings";
import { loadDeviceTweaks, resolveSettings, saveDeviceTweaks } from "./settings";

/** Keys that the "Depth" slider and the light preset drive (SPEC §5). */
const LIGHT_KEYS = ["hemiIntensity", "hemiGround", "dirIntensity"] as const;

const CLASSIC = LIGHT_PRESETS["classic"];
const STRONG = LIGHT_PRESETS["depth-strong"];
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const round = (v: number): number => Math.round(v * 1000) / 1000;

/** Light values for the "Depth" slider: 0 = classic rig, 1 = `depth-strong` (SPEC §5). */
export function depthToLight(depth: number): Pick<RenderSettings, "hemiIntensity" | "hemiGround" | "dirIntensity"> {
    const t = Math.min(1, Math.max(0, depth));
    return {
        hemiIntensity: round(lerp(CLASSIC.hemiIntensity, STRONG.hemiIntensity, t)),
        hemiGround: [0, 1, 2].map(i => round(lerp(CLASSIC.hemiGround[i] ?? 1, STRONG.hemiGround[i] ?? 1, t))) as [number, number, number],
        dirIntensity: round(lerp(CLASSIC.dirIntensity, STRONG.dirIntensity, t))
    };
}

/** Inverse of depthToLight, read from the ground colour (the part that changes most). */
export function lightToDepth(groundRed: number): number {
    const span = CLASSIC.hemiGround[0] - STRONG.hemiGround[0];
    return Math.min(1, Math.max(0, (CLASSIC.hemiGround[0] - groundRed) / span));
}

/**
 * Settings chain owner: classic → model override → device tweaks (SPEC §3.2, §5).
 * Tweaks are global for this device and never change what other visitors see.
 */
export class LightSettings {
    private _override: Partial<RenderSettings> | undefined;
    private _device: Partial<RenderSettings> = loadDeviceTweaks();

    public constructor(private readonly _onChange: (effective: RenderSettings) => void) {}

    /** What is drawn now. */
    public get effective(): RenderSettings {
        return resolveSettings(this._override, this._device);
    }

    /** The current character's look without this device's tweaks. */
    public get modelDefaults(): RenderSettings {
        return resolveSettings(this._override, {});
    }

    public get hasTweaks(): boolean {
        return Object.keys(this._device).length > 0;
    }

    /** Settings a model would get with this override (used while it is still loading). */
    public preview(o: Partial<RenderSettings> | undefined): RenderSettings {
        return resolveSettings(o, this._device);
    }

    /** Called when a model loads; the caller applies `effective` itself. */
    public setModelOverride(o: Partial<RenderSettings> | undefined): void {
        this._override = o;
    }

    public setTweak(patch: Partial<RenderSettings>): void {
        const clean = sanitizeSettings(patch, m => console.warn("[light panel]", m), "tweak");
        const next: Partial<RenderSettings> = { ...this._device, ...clean };
        // Picking a preset means "use this preset's lights": drop explicit light values.
        if (clean.lightPreset !== undefined) for (const k of LIGHT_KEYS) delete next[k];
        this._device = next;
        saveDeviceTweaks(next);
        this._onChange(this.effective);
    }

    public reset(): void {
        this._device = {};
        saveDeviceTweaks({});
        this._onChange(this.effective);
    }

    /**
     * The `render` block that reproduces the current look for this character in
     * `overrides.json` (AGENTS.md §4.1): every value that differs from classic.
     */
    public fixJson(directory: string): string {
        const eff = this.effective;
        const render: Record<string, unknown> = {};
        for (const [k, v] of Object.entries(eff)) {
            const base = (CLASSIC_SETTINGS as unknown as Record<string, unknown>)[k];
            if (JSON.stringify(v) !== JSON.stringify(base)) render[k] = v;
        }
        return JSON.stringify({ [directory]: { render } }, null, 2);
    }
}
