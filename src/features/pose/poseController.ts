import type { ArcRotateCamera } from "@babylonjs/core/Cameras/arcRotateCamera";
import { PointerEventTypes } from "@babylonjs/core/Events/pointerEvents";
import { GizmoManager } from "@babylonjs/core/Gizmos/gizmoManager";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Matrix, Quaternion, Vector3 } from "@babylonjs/core/Maths/math.vector";
import { Space } from "@babylonjs/core/Maths/math.axis";
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh";
import { CreateSphere } from "@babylonjs/core/Meshes/Builders/sphereBuilder";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import type { Observer } from "@babylonjs/core/Misc/observable";
import type { PointerInfoPre } from "@babylonjs/core/Events/pointerEvents";
import { UtilityLayerRenderer } from "@babylonjs/core/Rendering/utilityLayerRenderer";
import type { Scene } from "@babylonjs/core/scene";
import type { IMmdRuntimeBone } from "babylon-mmd/esm/Runtime/IMmdRuntimeBone";

import type { LoadedModel } from "../../scene/viewerScene";

/**
 * Curated humanoid subset of MMD bone names that get a handle (upstream sceneBuilder.ts:517-523).
 * Names a model lacks are skipped.
 */
export const POSABLE_BONE_NAMES: readonly string[] = [
    "センター", "上半身", "上半身2", "下半身", "首", "頭",
    "左肩", "左腕", "左ひじ", "左手首",
    "右肩", "右腕", "右ひじ", "右手首",
    "左足", "左ひざ", "左足首",
    "右足", "右ひざ", "右足首"
];

/** Upstream handle diameter is 0.35 (sceneBuilder.ts:583); touch screens get bigger targets (SPEC §6). */
const HANDLE_DIAMETER = { mouse: 0.35, touch: 0.6 };
/** A tap counts as "on" a handle within this many CSS pixels of its centre (touch-friendly picking). */
const TAP_RADIUS_PX = { mouse: 14, touch: 28 };
/** Pointer movement that still counts as a click, not a drag (upstream CLICK_SLOP). */
const CLICK_SLOP = 5;

interface PoseHandle {
    mesh: Mesh;
    bone: IMmdRuntimeBone;
}

/**
 * Interactive joint posing, port of upstream PoseController (sceneBuilder.ts:530-810):
 * handle spheres in a utility layer, a rotation gizmo, rotations applied in the bone's LOCAL
 * space (L = W × P⁻¹), click-vs-drag detection, reset to the rest pose.
 *
 * Differences (SPEC §6): bigger handles and screen-space tap picking on touch screens; IK is
 * switched off while posing so knee/leg handles are not overwritten by the leg IK every frame
 * (there is no animation in v1, so IK only ever re-solved the rest pose); the rest-pose reset
 * is done here rather than through babylon-mmd's private `_resetPose`.
 */
export class PoseController {
    private _handles: PoseHandle[] = [];
    private _util: UtilityLayerRenderer | null = null;
    private _gizmo: GizmoManager | null = null;
    private _syncObserver: Observer<Scene> | null = null;
    private _pointerObserver: Observer<PointerInfoPre> | null = null;
    private _model: LoadedModel | null = null;
    private _enabled = false;
    private _dragging = false;
    private _lastHandleTap = -Infinity;
    private readonly _tmpMatrix = new Matrix();
    private readonly _tmpQuat = new Quaternion();
    private readonly _parentWorldRotInv = new Matrix();
    private readonly _tmpMatrixA = new Matrix();
    private readonly _tmpQuatA = new Quaternion();
    private readonly _tmpVec = new Vector3();

    public constructor(private readonly _scene: Scene, private readonly _camera: ArcRotateCamera, private readonly _touch: boolean) {}

    public get hasBones(): boolean {
        return this._handles.length > 0;
    }

    public get enabled(): boolean {
        return this._enabled;
    }

    /** True right after a tap landed on a handle (so a double tap there doesn't reset the camera). */
    public tappedHandleRecently(ms = 450): boolean {
        return performance.now() - this._lastHandleTap < ms;
    }

    /** Builds handles for a model; `null` (or a model without runtime) leaves posing unavailable. */
    public attach(model: LoadedModel | null): void {
        this.dispose();
        const mmd = model?.mmdModel;
        if (!model || !mmd) return;

        const util = new UtilityLayerRenderer(this._scene);
        util.setRenderCamera(this._camera);
        util.pickingEnabled = true;
        util.utilityLayerScene.autoClearDepthAndStencil = true;
        util.pickUtilitySceneFirst = true;
        util.processAllEvents = true;
        this._util = util;
        this._model = model;

        const mat = new StandardMaterial("poseHandleMat", util.utilityLayerScene);
        mat.disableLighting = true;
        mat.emissiveColor = new Color3(0.2, 0.7, 1.0);
        mat.alpha = 0.85;

        const diameter = this._touch ? HANDLE_DIAMETER.touch : HANDLE_DIAMETER.mouse;
        for (const bone of mmd.runtimeBones) {
            if (!POSABLE_BONE_NAMES.includes(bone.name)) continue;
            const sphere = CreateSphere(`poseHandle_${bone.name}`, { diameter, segments: 8 }, util.utilityLayerScene);
            sphere.material = mat;
            sphere.isPickable = true;
            sphere.rotationQuaternion = new Quaternion();
            sphere.setEnabled(false);
            this._handles.push({ mesh: sphere, bone });
        }
        if (this._handles.length === 0) {
            this.dispose();
            return;
        }

        const gm = new GizmoManager(this._scene, 3, util);
        gm.usePointerToAttachGizmos = false;
        gm.rotationGizmoEnabled = true; // rotation only — translation stays off (upstream)
        const rot = gm.gizmos.rotationGizmo;
        if (rot) {
            rot.scaleRatio = this._touch ? 1.7 : 1.3;
            rot.updateGizmoRotationToMatchAttachedMesh = true;
            rot.onDragStartObservable.add(() => {
                this._dragging = true;
                const handle = this._handleOf(rot.attachedMesh);
                if (handle) this._captureParentWorldRotationInv(handle);
            });
            rot.onDragEndObservable.add(() => { this._dragging = false; });
            rot.onDragObservable.add(() => {
                const attached = rot.attachedMesh;
                const handle = this._handleOf(attached);
                if (!attached?.rotationQuaternion || !handle) return;
                // L_new = W_new × P⁻¹ with rotation matrices (Babylon's child.multiply(parent) order),
                // applied in LOCAL space — the space the MMD runtime reads (upstream sceneBuilder.ts:617-640).
                Matrix.FromQuaternionToRef(attached.rotationQuaternion, this._tmpMatrixA);
                this._tmpMatrixA.multiplyToRef(this._parentWorldRotInv, this._tmpMatrixA);
                Quaternion.FromRotationMatrixToRef(this._tmpMatrixA, this._tmpQuatA);
                this._tmpQuatA.normalize();
                handle.bone.linkedBone.setRotationQuaternion(this._tmpQuatA, Space.LOCAL);
            });
        }
        this._gizmo = gm;

        // Manual attach (upstream sceneBuilder.ts:650-683): pointer down on a handle selects it;
        // a click (not a drag) on empty space deselects, so dragging empty space still orbits.
        let downX = 0;
        let downY = 0;
        let pendingDetach = false;
        this._pointerObserver = this._scene.onPrePointerObservable.add(pi => {
            if (!this._enabled || this._dragging || gm.isDragging) return;
            if (pi.type === PointerEventTypes.POINTERDOWN) {
                downX = this._scene.pointerX;
                downY = this._scene.pointerY;
                const picked = this._pickHandle(downX, downY);
                if (picked) {
                    gm.attachToMesh(picked.mesh);
                    this._lastHandleTap = performance.now();
                    pendingDetach = false;
                } else {
                    pendingDetach = true;
                }
            } else if (pi.type === PointerEventTypes.POINTERUP && pendingDetach) {
                const moved = Math.abs(this._scene.pointerX - downX) + Math.abs(this._scene.pointerY - downY);
                if (moved <= CLICK_SLOP) gm.attachToMesh(null);
                pendingDetach = false;
            }
        });
    }

    public enable(): void {
        if (this._enabled || !this.hasBones) return;
        this._enabled = true;
        this._util?.setRenderCamera(this._camera);
        // Posing replaces IK: otherwise the leg IK re-solves knees/legs every frame.
        this._model?.mmdModel?.ikSolverStates.fill(0);
        for (const h of this._handles) h.mesh.setEnabled(true);
        this._sync();
        this._syncObserver = this._scene.onBeforeRenderObservable.add(this._sync);
    }

    public disable(): void {
        if (!this._enabled) return;
        this._enabled = false;
        if (this._syncObserver) {
            this._scene.onBeforeRenderObservable.remove(this._syncObserver);
            this._syncObserver = null;
        }
        this._gizmo?.attachToMesh(null);
        for (const h of this._handles) h.mesh.setEnabled(false);
    }

    /** Back to the rest pose: rest translation + identity rotation on every bone (as MmdModel._resetPose). */
    public resetPose(): void {
        const model = this._model;
        if (!model?.mmdModel) return;
        const position = new Vector3();
        const identity = Quaternion.Identity();
        for (const rb of model.mmdModel.runtimeBones) {
            const bone = rb.linkedBone;
            bone.getRestMatrix().getTranslationToRef(position);
            bone.position = position;
            bone.setRotationQuaternion(identity, Space.LOCAL);
        }
        this._gizmo?.attachToMesh(null);
    }

    public dispose(): void {
        this.disable();
        if (this._pointerObserver) {
            this._scene.onPrePointerObservable.remove(this._pointerObserver);
            this._pointerObserver = null;
        }
        this._gizmo?.dispose();
        this._gizmo = null;
        for (const h of this._handles) h.mesh.dispose();
        this._handles = [];
        this._util?.dispose();
        this._util = null;
        this._model = null;
    }

    private _handleOf(mesh: AbstractMesh | null | undefined): PoseHandle | undefined {
        return mesh ? this._handles.find(h => h.mesh === mesh) : undefined;
    }

    /** Ray pick first (upstream); else the handle whose centre is nearest on screen within the tap radius. */
    private _pickHandle(x: number, y: number): PoseHandle | undefined {
        const util = this._util;
        if (!util) return undefined;
        const meshes = new Set<AbstractMesh>(this._handles.map(h => h.mesh));
        const hit = util.utilityLayerScene.pick(x, y, m => meshes.has(m), false, this._camera);
        const byRay = hit?.hit ? this._handleOf(hit.pickedMesh) : undefined;
        if (byRay) return byRay;

        const engine = this._scene.getEngine();
        const w = engine.getRenderWidth();
        const hgt = engine.getRenderHeight();
        // Pointer coordinates are CSS pixels; projected ones are render pixels.
        const cssScale = w / Math.max(1, engine.getRenderingCanvasClientRect()?.width ?? w);
        const viewport = this._camera.viewport.toGlobal(w, hgt);
        const transform = this._scene.getTransformMatrix();
        const radius = (this._touch ? TAP_RADIUS_PX.touch : TAP_RADIUS_PX.mouse) * cssScale;
        let best: PoseHandle | undefined;
        let bestDist = radius;
        for (const h of this._handles) {
            Vector3.ProjectToRef(h.mesh.position, Matrix.IdentityReadOnly, transform, viewport, this._tmpVec);
            if (this._tmpVec.z < 0 || this._tmpVec.z > 1) continue; // behind the camera
            const d = Math.hypot(this._tmpVec.x - x * cssScale, this._tmpVec.y - y * cssScale);
            if (d < bestDist) {
                bestDist = d;
                best = h;
            }
        }
        return best;
    }

    /** Keeps handles glued to their bones every frame (upstream _sync). */
    private readonly _sync = (): void => {
        const mesh = this._model?.mesh;
        if (!mesh) return;
        const meshWorld = mesh.getWorldMatrix();
        for (const h of this._handles) {
            h.bone.getWorldMatrixToRef(this._tmpMatrix).multiplyToRef(meshWorld, this._tmpMatrix);
            this._tmpMatrix.getTranslationToRef(h.mesh.position);
            if (!this._dragging) {
                Quaternion.FromRotationMatrixToRef(this._tmpMatrix, this._tmpQuat);
                h.mesh.rotationQuaternion?.copyFrom(this._tmpQuat);
            }
        }
    };

    /** Inverse world rotation of the bone's parent frame, captured at drag start (upstream). */
    private _captureParentWorldRotationInv(handle: PoseHandle): void {
        const mesh = this._model?.mesh;
        if (!mesh) {
            Matrix.IdentityToRef(this._parentWorldRotInv);
            return;
        }
        const parent = handle.bone.parentBone;
        if (parent) parent.getWorldMatrixToRef(this._tmpMatrix).multiplyToRef(mesh.getWorldMatrix(), this._tmpMatrix);
        else this._tmpMatrix.copyFrom(mesh.getWorldMatrix());
        Quaternion.FromRotationMatrixToRef(this._tmpMatrix, this._tmpQuatA);
        this._tmpQuatA.normalize();
        Matrix.FromQuaternionToRef(this._tmpQuatA, this._parentWorldRotInv);
        this._parentWorldRotInv.invert();
    }
}
