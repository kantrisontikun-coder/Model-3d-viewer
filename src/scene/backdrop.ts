import { Layer } from "@babylonjs/core/Layers/layer";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import { Color4 } from "@babylonjs/core/Maths/math.color";
import type { Scene } from "@babylonjs/core/scene";

import type { SceneBackdrop } from "../shared/types";
import { upstreamRes } from "../shared/upstream";

/** Upstream clear colours (sceneBuilder.ts:1857-1866). */
const HOYO_DARK_CLEAR = new Color4(0.001, 0.001, 0.001, 1);
const HOYO_LIGHT_CLEAR = new Color4(1, 1, 1, 1);
/** Studio backgrounds (SPEC §12.3): flat, neutral, close to the UI's own glass tone. */
const STUDIO_DARK = new Color4(0.105, 0.113, 0.137, 1);
const STUDIO_LIGHT = new Color4(0.905, 0.91, 0.925, 1);
/** Checkerboard cell for Cutout, in CSS pixels. */
const CHECKER_CELL = 14;

function checkerDataUrl(): string {
    const c = document.createElement("canvas");
    c.width = c.height = 2;
    const g = c.getContext("2d");
    if (g) {
        g.fillStyle = "#cfd1d6";
        g.fillRect(0, 0, 2, 2);
        g.fillStyle = "#b4b7be";
        g.fillRect(0, 0, 1, 1);
        g.fillRect(1, 1, 1, 1);
    }
    return c.toDataURL("image/png");
}

/**
 * What is drawn behind the model: the upstream Hoyo images (light/dark), two flat studio colours,
 * or a checkerboard that stands for "transparent" (Cutout; the reference sheet then exports a
 * transparent PNG). The element stage sphere is separate (ViewerScene.setStageVisible).
 */
export class Backdrop {
    private readonly _layer: Layer;
    private readonly _lightBg: Texture;
    private readonly _darkBg: Texture;
    private readonly _checker: Texture;
    private _kind: SceneBackdrop = "hoyo-dark";
    private _suspended = false;

    public constructor(private readonly _scene: Scene, private readonly _canvas: HTMLCanvasElement) {
        // Background layer (upstream sceneBuilder.ts:899-966).
        this._layer = new Layer("background", upstreamRes("res/stages/hoyo.png"), _scene, true, new Color4(1, 1, 1, 1));
        this._lightBg = new Texture(upstreamRes("res/stages/hoyo.png"), _scene, true);
        this._darkBg = new Texture(upstreamRes("res/stages/hoyo_dark.png"), _scene, true);
        this._checker = new Texture(checkerDataUrl(), _scene, true, false, Texture.NEAREST_SAMPLINGMODE);
        this._checker.wrapU = Texture.WRAP_ADDRESSMODE;
        this._checker.wrapV = Texture.WRAP_ADDRESSMODE;
        this._layer.texture = this._darkBg;
    }

    public get kind(): SceneBackdrop {
        return this._kind;
    }

    public set(kind: SceneBackdrop): void {
        this._kind = kind;
        if (!this._suspended) this._apply();
    }

    /** Plain capture (snapshots): no image behind the model, the given clear colour instead. */
    public suspend(clear: Color4): void {
        this._suspended = true;
        this._layer.isEnabled = false;
        this._scene.clearColor = clear;
    }

    public resume(): void {
        this._suspended = false;
        this._apply();
    }

    /** Cover-fit the square Hoyo images, tile the checkerboard (upstream coverTextureUVs). */
    public fit(): void {
        const layer = this._layer;
        const w = this._canvas.width;
        const h = Math.max(1, this._canvas.height);
        if (this._kind === "cutout") {
            layer.scale.x = 1;
            layer.scale.y = 1;
            const cell = CHECKER_CELL * 2 * (w / Math.max(1, this._canvas.clientWidth));
            this._checker.uScale = w / cell;
            this._checker.vScale = h / cell;
            return;
        }
        const aspect = w / h;
        if (aspect > 1) {
            layer.scale.y = aspect;
            layer.scale.x = 1;
        } else {
            layer.scale.y = 1;
            layer.scale.x = 1 / aspect;
        }
        for (const tex of [this._lightBg, this._darkBg]) {
            if (aspect > 1) {
                tex.uScale = 1; tex.vScale = 1 / layer.scale.y;
                tex.uOffset = 0; tex.vOffset = (1 - tex.vScale) * 0.5;
            } else {
                tex.uScale = 1 / layer.scale.x; tex.vScale = 1;
                tex.uOffset = (1 - tex.uScale) * 0.5; tex.vOffset = 0;
            }
        }
    }

    private _apply(): void {
        const k = this._kind;
        const layer = this._layer;
        layer.isEnabled = k === "hoyo-dark" || k === "hoyo-light" || k === "cutout";
        if (k === "hoyo-dark" || k === "hoyo-light") layer.texture = k === "hoyo-dark" ? this._darkBg : this._lightBg;
        if (k === "cutout") layer.texture = this._checker;
        this._scene.clearColor = (k === "hoyo-dark" ? HOYO_DARK_CLEAR
            : k === "hoyo-light" || k === "cutout" ? HOYO_LIGHT_CLEAR
                : k === "studio-dark" ? STUDIO_DARK : STUDIO_LIGHT).clone();
        this.fit();
    }
}
