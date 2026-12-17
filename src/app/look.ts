import type { DefaultRenderingPipeline } from "@babylonjs/core/PostProcesses/RenderPipeline/Pipelines/defaultRenderingPipeline";

import { applyLighting } from "../rendering/lighting";
import { applyMaterialSettings } from "../rendering/materials";
import { applyPostProcess, createPipeline, setFullQualityAntialiasing } from "../rendering/postProcess";
import { AutoQuality } from "../scene/quality";
import type { ViewerScene } from "../scene/viewerScene";
import type { RenderSettings } from "../shared/renderSettings";
import { LightSettings } from "./lightSettings";
import { loadHighQuality, saveHighQuality } from "./settings";
import type { AppState } from "./state";
import type { Store } from "./store";

/**
 * The character's look: lights, post-process and materials, driven by the settings chain
 * classic → model override → device tweaks (SPEC §3.2, §5). Publishes the result to the store.
 */
export class Look {
    private readonly _pipeline: DefaultRenderingPipeline;
    private readonly _light = new LightSettings(() => this.apply());
    private readonly _quality: AutoQuality;

    public constructor(private readonly _viewer: ViewerScene, private readonly _store: Store<AppState>, private readonly _isMobile: boolean) {
        this._pipeline = createPipeline(_viewer.scene, [_viewer.camera], _isMobile);
        this._quality = new AutoQuality(_viewer.scene.getEngine(), f => _store.set({ renderScale: f }));
        this.setHighQuality(loadHighQuality(), false);
        this.apply();
    }

    /**
     * "High quality" forces full resolution and MSAA; otherwise phones/tablets use automatic
     * quality and FXAA, desktops stay at full quality (SPEC §3.6).
     */
    public setHighQuality(on: boolean, remember = true): void {
        if (remember) saveHighQuality(on);
        setFullQualityAntialiasing(this._pipeline, on || !this._isMobile);
        const auto = this._isMobile && !on;
        this._quality.setEnabled(auto);
        this._store.set({ highQuality: on, autoQuality: auto, renderScale: this._quality.fraction });
    }

    /** Model loading drops the frame rate briefly; don't count that as a slow device. */
    public holdQuality(): void {
        this._quality.hold();
    }

    /** Settings a model would get with this override (used while it is still loading). */
    public preview(o: Partial<RenderSettings> | undefined): RenderSettings {
        return this._light.preview(o);
    }

    /** Call after a model is shown. */
    public useModelOverride(o: Partial<RenderSettings> | undefined): void {
        this._light.setModelOverride(o);
        this.apply();
    }

    public apply(): void {
        const s = this._light.effective;
        applyLighting(this._viewer.hemiLight, this._viewer.dirLight, s);
        applyPostProcess(this._pipeline, s);
        const model = this._viewer.model;
        if (model) applyMaterialSettings(model.materials, s);
        this._store.set({ light: { effective: s, defaults: this._light.modelDefaults, hasTweaks: this._light.hasTweaks } });
    }

    public setTweak(patch: Partial<RenderSettings>): void {
        this._light.setTweak(patch);
    }

    public reset(): void {
        this._light.reset();
    }

    /** Copies the `overrides.json` entry for `directory`; resolves to the text and whether the copy worked. */
    public async copyFix(directory: string): Promise<{ json: string; copied: boolean }> {
        const json = this._light.fixJson(directory);
        try {
            await navigator.clipboard.writeText(json);
            return { json, copied: true };
        } catch {
            // reason: clipboard blocked (insecure context / permission); the panel shows the text to copy by hand
            return { json, copied: false };
        }
    }
}
