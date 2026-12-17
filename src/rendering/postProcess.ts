import type { Camera } from "@babylonjs/core/Cameras/camera";
import { ImageProcessingConfiguration } from "@babylonjs/core/Materials/imageProcessingConfiguration";
import { Color4 } from "@babylonjs/core/Maths/math.color";
import { DefaultRenderingPipeline } from "@babylonjs/core/PostProcesses/RenderPipeline/Pipelines/defaultRenderingPipeline";
import type { Scene } from "@babylonjs/core/scene";

import type { RenderSettings, ToneMapping } from "../shared/renderSettings";

/** Creates the post pipeline with upstream values (sceneBuilder.ts:884-895). */
export function createPipeline(scene: Scene, cameras: Camera[], isMobile: boolean): DefaultRenderingPipeline {
    const p = new DefaultRenderingPipeline("default", true, scene, cameras);
    // Upstream uses MSAA x4 everywhere; on phones FXAA alone is much cheaper (SPEC §3.6).
    p.samples = isMobile ? 1 : 4;
    p.fxaaEnabled = true;
    p.chromaticAberrationEnabled = true;
    p.chromaticAberration.aberrationAmount = 1;
    p.imageProcessingEnabled = true;
    p.imageProcessing.vignetteWeight = 0.5;
    p.imageProcessing.vignetteStretch = 0.5;
    p.imageProcessing.vignetteColor = new Color4(0, 0, 0, 0);
    p.imageProcessing.vignetteEnabled = true;
    p.depthOfFieldEnabled = false;
    return p;
}

/** MSAA ×4 for full quality, FXAA only otherwise (SPEC §3.6). */
export function setFullQualityAntialiasing(p: DefaultRenderingPipeline, full: boolean): void {
    p.samples = full ? 4 : 1;
}

const TONE_MAPPING: Record<Exclude<ToneMapping, "none">, number> = {
    "aces": ImageProcessingConfiguration.TONEMAPPING_ACES,
    "khr-pbr-neutral": ImageProcessingConfiguration.TONEMAPPING_KHR_PBR_NEUTRAL
};

export function applyPostProcess(p: DefaultRenderingPipeline, s: RenderSettings): void {
    const ip = p.imageProcessing;
    ip.exposure = s.exposure;
    ip.contrast = s.contrast;
    if (s.toneMapping === "none") {
        ip.toneMappingEnabled = false;
        ip.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_ACES; // upstream leaves ACES selected
    } else {
        ip.toneMappingEnabled = true;
        ip.toneMappingType = TONE_MAPPING[s.toneMapping];
    }
    p.chromaticAberrationEnabled = s.chromaticAberration > 0;
    p.chromaticAberration.aberrationAmount = s.chromaticAberration;
}
