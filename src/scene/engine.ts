import { Engine } from "@babylonjs/core/Engines/engine";
import { RegisterDxBmpTextureLoader } from "babylon-mmd/esm/Loader/registerDxBmpTextureLoader";
import { SdefInjector } from "babylon-mmd/esm/Loader/sdefInjector";

/** Engine with upstream options (src/index.ts:45-55), but context loss is handled (SPEC §3.6). */
export function createEngine(canvas: HTMLCanvasElement): Engine {
    const engine = new Engine(canvas, false, {
        preserveDrawingBuffer: false,
        stencil: false,
        antialias: true,
        alpha: false,
        premultipliedAlpha: false,
        powerPreference: "high-performance",
        doNotHandleTouchAction: false,
        doNotHandleContextLost: false,
        audioEngine: false
    }, true);
    // SDEF on shadow / outline / depth rendering (upstream sceneBuilder.ts:100).
    SdefInjector.OverrideEngineCreateEffect(engine);
    RegisterDxBmpTextureLoader();
    return engine;
}

export function isMobileDevice(): boolean {
    // Same test as upstream (sceneBuilder.ts:187) plus iPadOS, which reports as Mac.
    return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent)
        || (navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent));
}
