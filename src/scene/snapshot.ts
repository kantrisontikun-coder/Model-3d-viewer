import { FreeCamera } from "@babylonjs/core/Cameras/freeCamera";
import { Matrix, Vector3 } from "@babylonjs/core/Maths/math.vector";
import { CreateScreenshotUsingRenderTargetAsync } from "@babylonjs/core/Misc/screenshotTools";
import { Color4 } from "@babylonjs/core/Maths/math.color";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";

import type { LoadedModel, ViewerScene } from "./viewerScene";

/** Head bone names in MMD models (standard Japanese name first). */
const HEAD_BONES = ["頭", "首"];

/** World position of the model's head; falls back to near the top of its bounding box. */
function headPosition(model: LoadedModel): Vector3 {
    const bone = model.mmdModel?.runtimeBones.find(b => HEAD_BONES.includes(b.name));
    if (bone) {
        const m = new Matrix();
        bone.getWorldMatrixToRef(m).multiplyToRef(model.mesh.getWorldMatrix(), m);
        return m.getTranslation();
    }
    const { min, max } = model.mesh.getHierarchyBoundingVectors(true);
    return new Vector3((min.x + max.x) / 2, max.y - (max.y - min.y) * 0.08, (min.z + max.z) / 2);
}

/**
 * Small face/upper-body picture of the current model for the outfit strip (SPEC §4.3).
 * Uses a temporary camera in front of the head; the live camera is not touched.
 * Returns a data URL.
 */
export async function captureFace(viewer: ViewerScene, model: LoadedModel, size = 128): Promise<string> {
    const scene = viewer.scene;
    const head = headPosition(model);
    // The head bone sits at the base of the head; aim a bit above it so the face is centred
    // with the shoulders below. The model faces -Z. Frame height ≈ 5 units (MMD scale).
    const target = head.add(new Vector3(0, 0.5, 0));
    const cam = new FreeCamera("faceSnapshot", target.add(new Vector3(0, 0.3, -12)), scene, false);
    cam.fov = 0.42;
    cam.minZ = 0.1;
    cam.setTarget(target);
    // Only the model, on a plain dark-grey background (no stage sphere, ground, logo or particles).
    const meshes = (model.mesh.metadata.meshes as Mesh[]).slice();
    try {
        return await viewer.withPlainCapture(new Color4(0.16, 0.17, 0.19, 1), () =>
            CreateScreenshotUsingRenderTargetAsync(scene.getEngine(), cam, { width: size, height: size }, "image/webp", 4, true,
                undefined, undefined, undefined, undefined, 0.85, rtt => { rtt.renderList = meshes; }));
    } finally {
        cam.dispose();
    }
}
