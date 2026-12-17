import { PoseController } from "../features/pose/poseController";
import type { LoadedModel, ViewerScene } from "../scene/viewerScene";
import type { AppState } from "./state";
import type { Store } from "./store";

/**
 * 🕴 Pose mode (SPEC §6): wraps the ported PoseController and keeps the store in sync.
 * The pose stays while the camera moves; a new model starts in its rest pose with pose mode off.
 */
export class PoseMode {
    private readonly _pose: PoseController;

    public constructor(viewer: ViewerScene, private readonly _store: Store<AppState>, isMobile: boolean) {
        this._pose = new PoseController(viewer.scene, viewer.camera, isMobile);
    }

    /** Call whenever the shown model changes (or is removed). */
    public attach(model: LoadedModel | null): void {
        this._pose.attach(model);
        this._store.set({ poseMode: false, canPose: this._pose.hasBones });
    }

    public toggle(): void {
        const on = !this._store.get().poseMode;
        if (on && !this._pose.hasBones) return;
        if (on) this._pose.enable();
        else this._pose.disable();
        this._store.set({ poseMode: on });
    }

    public reset(): void {
        this._pose.resetPose();
    }

    /** A double tap on a handle must not reset the camera. */
    public tappedHandleRecently(): boolean {
        return this._pose.tappedHandleRecently();
    }
}
