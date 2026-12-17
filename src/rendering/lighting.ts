import type { DirectionalLight } from "@babylonjs/core/Lights/directionalLight";
import type { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight";
import { Color3 } from "@babylonjs/core/Maths/math.color";

import type { RenderSettings } from "../shared/renderSettings";
import { resolveLightValues } from "../shared/renderSettings";

/** Applies light intensities/colours from resolved settings (SPEC §3.2). */
export function applyLighting(hemi: HemisphericLight, dir: DirectionalLight, s: RenderSettings): void {
    const v = resolveLightValues(s);
    hemi.intensity = v.hemiIntensity;
    hemi.groundColor = new Color3(v.hemiGround[0], v.hemiGround[1], v.hemiGround[2]);
    hemi.specular = Color3.Black();
    dir.intensity = v.dirIntensity;
}
