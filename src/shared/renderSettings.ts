/**
 * Rendering settings resolved by the settings chain classic → model override → device tweak
 * (SPEC §3.2). Pure data; `rendering/` applies it to the scene.
 */
export type LightPreset = "classic" | "depth" | "depth-strong";
export type ToneMapping = "none" | "khr-pbr-neutral" | "aces";
export type AlphaMode = "classic" | "auto" | "opaque" | "blend" | "test";
export type Rgb = [number, number, number];

export interface RenderSettings {
    lightPreset: LightPreset;
    /** Explicit values override the preset when set. */
    hemiIntensity?: number;
    hemiGround?: Rgb;
    dirIntensity?: number;
    exposure: number;
    contrast: number;
    toneMapping: ToneMapping;
    chromaticAberration: number;
    diffuseScale: number;
    ambientScale: number;
    sphereAddStrength: number;
    /** Multiplies PMX specular colour (highlight strength). */
    specularScale: number;
    toon: boolean;
    outline: boolean;
    outlineScale: number;
    alphaMode: AlphaMode;
}

export interface LightValues {
    hemiIntensity: number;
    hemiGround: Rgb;
    dirIntensity: number;
}

/** Upstream values: sceneBuilder.ts:246-252 (classic) and audit §2.3 (depth presets). */
export const LIGHT_PRESETS: Record<LightPreset, LightValues> = {
    "classic": { hemiIntensity: 0.4, hemiGround: [1, 1, 1], dirIntensity: 0.8 },
    "depth": { hemiIntensity: 0.3, hemiGround: [1, 1, 1], dirIntensity: 0.7 },
    "depth-strong": { hemiIntensity: 0.3, hemiGround: [0.35, 0.35, 0.4], dirIntensity: 0.75 }
};

/** The classic look = upstream exactly (SPEC §3.2, owner decision D6). */
export const CLASSIC_SETTINGS: Readonly<RenderSettings> = Object.freeze({
    lightPreset: "classic",
    exposure: 1,
    contrast: 1,
    toneMapping: "none",
    chromaticAberration: 1,
    diffuseScale: 1,
    ambientScale: 1,
    sphereAddStrength: 1,
    specularScale: 1,
    toon: true,
    outline: true,
    outlineScale: 1,
    alphaMode: "classic"
});

export function resolveLightValues(s: RenderSettings): LightValues {
    const p = LIGHT_PRESETS[s.lightPreset];
    return {
        hemiIntensity: s.hemiIntensity ?? p.hemiIntensity,
        hemiGround: s.hemiGround ?? p.hemiGround,
        dirIntensity: s.dirIntensity ?? p.dirIntensity
    };
}

const RANGES: Record<string, [number, number]> = {
    hemiIntensity: [0, 1.5],
    dirIntensity: [0, 1.5],
    exposure: [0.3, 2],
    contrast: [0.5, 2],
    chromaticAberration: [0, 2],
    diffuseScale: [0.3, 1.2],
    ambientScale: [0, 1],
    sphereAddStrength: [0, 1],
    specularScale: [0, 1],
    outlineScale: [0, 3]
};

const ENUMS: Record<string, readonly string[]> = {
    lightPreset: ["classic", "depth", "depth-strong"],
    toneMapping: ["none", "khr-pbr-neutral", "aces"],
    alphaMode: ["classic", "auto", "opaque", "blend", "test"]
};

/**
 * Validates a partial settings object from JSON (overrides file or localStorage).
 * Unknown keys and bad values are dropped with a warning; numbers are clamped (SPEC §3.4).
 */
export function sanitizeSettings(raw: unknown, warn: (msg: string) => void, where: string): Partial<RenderSettings> {
    const out: Record<string, unknown> = {};
    if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
        warn(`${where}: render settings must be an object`);
        return {};
    }
    for (const [key, value] of Object.entries(raw)) {
        const range = RANGES[key];
        const allowed = ENUMS[key];
        if (range) {
            if (typeof value !== "number" || !Number.isFinite(value)) { warn(`${where}.${key}: expected a number`); continue; }
            const clamped = Math.min(range[1], Math.max(range[0], value));
            if (clamped !== value) warn(`${where}.${key}: ${value} clamped to ${clamped}`);
            out[key] = clamped;
        } else if (allowed) {
            if (typeof value !== "string" || !allowed.includes(value)) { warn(`${where}.${key}: expected one of ${allowed.join(", ")}`); continue; }
            out[key] = value;
        } else if (key === "toon" || key === "outline") {
            if (typeof value !== "boolean") { warn(`${where}.${key}: expected true/false`); continue; }
            out[key] = value;
        } else if (key === "hemiGround") {
            if (!Array.isArray(value) || value.length !== 3 || !value.every(v => typeof v === "number" && v >= 0 && v <= 1)) {
                warn(`${where}.hemiGround: expected [r, g, b] with values 0–1`);
                continue;
            }
            out[key] = value as Rgb;
        } else {
            warn(`${where}.${key}: unknown setting (ignored)`);
        }
    }
    return out as Partial<RenderSettings>;
}
