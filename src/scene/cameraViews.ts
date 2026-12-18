import type { ArcRotateCamera } from "@babylonjs/core/Cameras/arcRotateCamera";
import { Camera } from "@babylonjs/core/Cameras/camera";
import type { Observer } from "@babylonjs/core/Misc/observable";
import type { Scene } from "@babylonjs/core/scene";

import type { CameraView } from "../shared/types";

/**
 * Camera pill (SPEC §12.4): turn the orbit camera to a fixed side at the current zoom, and an
 * orthographic (no perspective) mode for proportion-true references.
 * Angles: the default camera sits at -Z looking at the model's face (upstream position (0,10,-30)),
 * so front = -90°, back = +90°, side = 0° (the model's left side).
 */
const VIEW_ALPHA: Record<CameraView, number> = { front: -Math.PI / 2, side: 0, back: Math.PI / 2 };
const LEVEL_BETA = Math.PI / 2;
const TURN_MS = 380;

/** Shortest signed angle from `a` to `b`. */
function angleDelta(a: number, b: number): number {
    const d = (b - a) % (2 * Math.PI);
    return d > Math.PI ? d - 2 * Math.PI : d < -Math.PI ? d + 2 * Math.PI : d;
}

export class CameraViews {
    private _turn: Observer<Scene> | null = null;
    private _orthoSync: Observer<Scene> | null = null;

    public constructor(private readonly _scene: Scene, private readonly _camera: ArcRotateCamera) {}

    public get ortho(): boolean {
        return this._camera.mode === Camera.ORTHOGRAPHIC_CAMERA;
    }

    /** Eases alpha/beta to the chosen side; radius and target (zoom and pan) stay. */
    public turnTo(view: CameraView, animate = true): void {
        const cam = this._camera;
        this._stopTurn();
        const a0 = cam.alpha;
        const b0 = cam.beta;
        const da = angleDelta(a0, VIEW_ALPHA[view]);
        const db = LEVEL_BETA - b0;
        if (!animate) {
            cam.alpha = a0 + da;
            cam.beta = LEVEL_BETA;
            return;
        }
        const start = performance.now();
        this._turn = this._scene.onBeforeRenderObservable.add(() => {
            const t = Math.min(1, (performance.now() - start) / TURN_MS);
            const e = 1 - Math.pow(1 - t, 3); // ease-out cubic
            cam.alpha = a0 + da * e;
            cam.beta = b0 + db * e;
            if (t >= 1) this._stopTurn();
        });
    }

    /** Orthographic projection sized from the orbit radius, so zooming keeps working. */
    public setOrtho(on: boolean): void {
        const cam = this._camera;
        if (on === this.ortho) return;
        if (!on) {
            if (this._orthoSync) this._scene.onBeforeRenderObservable.remove(this._orthoSync);
            this._orthoSync = null;
            cam.mode = Camera.PERSPECTIVE_CAMERA;
            return;
        }
        cam.mode = Camera.ORTHOGRAPHIC_CAMERA;
        const sync = (): void => {
            // Same framing as the perspective view at the target's distance.
            const half = cam.radius * Math.tan(cam.fov / 2);
            const aspect = this._scene.getEngine().getAspectRatio(cam);
            cam.orthoTop = half;
            cam.orthoBottom = -half;
            cam.orthoLeft = -half * aspect;
            cam.orthoRight = half * aspect;
        };
        sync();
        this._orthoSync = this._scene.onBeforeRenderObservable.add(sync);
    }

    private _stopTurn(): void {
        if (this._turn) this._scene.onBeforeRenderObservable.remove(this._turn);
        this._turn = null;
    }
}
