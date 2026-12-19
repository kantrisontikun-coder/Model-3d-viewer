import type { PoseController } from "../features/pose/poseController";
import { POSABLE_BONE_NAMES, POSABLE_VRM_BONES } from "../features/pose/posableBones";
import type { LoadedModel, ViewerScene } from "../scene/viewerScene";
import type { AppState } from "./state";
import type { Store } from "./store";

function hasPosableBones(model: LoadedModel | null): boolean {
    if (model?.mmdModel) return model.mmdModel.runtimeBones.some(b => POSABLE_BONE_NAMES.includes(b.name));
    return POSABLE_VRM_BONES.some(name => model?.humanoid?.has(name));
}

/**
 * 🕴 Pose mode (SPEC §6): wraps the ported PoseController and keeps the store in sync.
 * The pose stays while the camera moves; a new model starts in its rest pose with pose mode off.
 * The controller (gizmo code) is loaded the first time pose mode is turned on.
 */
export class PoseMode {
    private _pose: PoseController | null = null;
    private _loadingPose: Promise<PoseController> | null = null;
    private _model: LoadedModel | null = null;

    public constructor(private readonly _viewer: ViewerScene, private readonly _store: Store<AppState>, private readonly _isMobile: boolean) {}

    /** Call whenever the shown model changes (or is removed). */
    public attach(model: LoadedModel | null): void {
        this._model = model;
        this._pose?.attach(model);
        this._store.set({ poseMode: false, canPose: hasPosableBones(model) });
    }

    public async toggle(): Promise<void> {
        const on = !this._store.get().poseMode;
        if (on && !this._store.get().canPose) return;
        if (!on) {
            this._pose?.disable();
            this._store.set({ poseMode: false });
            return;
        }
        const model = this._model;
        const pose = await this._controller();
        if (model !== this._model) return; // another model arrived while the code was loading
        pose.enable();
        this._store.set({ poseMode: pose.enabled });
    }

    public reset(): void {
        this._pose?.resetPose();
    }

    /** A double tap on a handle must not reset the camera. */
    public tappedHandleRecently(): boolean {
        return this._pose?.tappedHandleRecently() ?? false;
    }

    private _controller(): Promise<PoseController> {
        this._loadingPose ??= import("../features/pose/poseController").then(m => {
            const pose = new m.PoseController(this._viewer.scene, this._viewer.camera, this._isMobile);
            pose.attach(this._model);
            this._pose = pose;
            return pose;
        });
        return this._loadingPose;
    }
}
