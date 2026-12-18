import { ArcRotateCamera } from "@babylonjs/core/Cameras/arcRotateCamera";
import { Color4 } from "@babylonjs/core/Maths/math.color";
import { Matrix, Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import { CreateScreenshotUsingRenderTargetAsync } from "@babylonjs/core/Misc/screenshotTools";

import type { LoadedModel, ViewerScene } from "../../scene/viewerScene";
import type { CapturePose } from "./views";

/** Upstream capture height and MSAA samples (referenceSheet.ts:82-86). */
const CAPTURE_H = 1800;
const CAPTURE_H_MOBILE = 1200;
const CAPTURE_SAMPLES = 8;

interface ModelBounds {
    min: Vector3;
    max: Vector3;
    center: Vector3;
    height: number;
    girth: number;
}

/** World bounding box of the posed model (upstream computeModelBounds). */
function computeModelBounds(meshes: readonly AbstractMesh[]): ModelBounds {
    let min = new Vector3(Infinity, Infinity, Infinity);
    let max = new Vector3(-Infinity, -Infinity, -Infinity);
    for (const mesh of meshes) {
        mesh.refreshBoundingInfo({ applySkeleton: true, applyMorph: true });
        const box = mesh.getBoundingInfo().boundingBox;
        min = Vector3.Minimize(min, box.minimumWorld);
        max = Vector3.Maximize(max, box.maximumWorld);
    }
    if (!Number.isFinite(min.x)) {
        min = new Vector3(-8, 0, -8);
        max = new Vector3(8, 20, 8);
    }
    return { min, max, center: Vector3.Center(min, max), height: max.y - min.y, girth: Math.max(max.x - min.x, max.z - min.z) };
}

function headPosition(model: LoadedModel): Vector3 | null {
    const head = model.mmdModel?.runtimeBones.find(b => b.name === "頭");
    if (!head) return null;
    const m = new Matrix();
    head.getWorldMatrixToRef(m).multiplyToRef(model.mesh.getWorldMatrix(), m);
    return m.getTranslation();
}

/** Upstream capturePose framing (referenceSheet.ts:184-228): target first, then the absolute angles. */
function frame(cam: ArcRotateCamera, pose: CapturePose, b: ModelBounds, head: Vector3 | null): void {
    let radius: number;
    if (pose.frame === "face" || pose.frame === "head") {
        const headBase = head ? head.y : b.max.y - b.height * 0.08;
        cam.setTarget(new Vector3(head ? head.x : b.center.x, headBase - b.height * 0.02, head ? head.z : b.center.z));
        radius = Math.max(b.height * 0.4, 6);
    } else if (pose.frame === "feet") {
        cam.setTarget(new Vector3(b.center.x, b.min.y + b.height * 0.09, b.center.z));
        radius = Math.max(b.height * 0.34, 5);
    } else if (pose.frame === "mid") {
        cam.setTarget(new Vector3(b.center.x, b.center.y + b.height * 0.2, b.center.z));
        radius = Math.max(b.height * 0.55, 8);
    } else {
        cam.setTarget(b.center.clone());
        const halfExtent = Math.max(b.height, b.girth * 1.6) / 2;
        radius = (halfExtent * 1.18) / Math.tan((cam.fov || 0.8) / 2);
    }
    cam.alpha = pose.alpha;
    cam.beta = pose.beta;
    cam.radius = radius;
}

export interface CaptureOptions {
    /** Plain background behind the model (SPEC §7: no logo, stage or UI). */
    background: [number, number, number];
    /** Clear with alpha 0 so the tiles keep a transparent background (Cutout, D24). */
    transparent?: boolean;
    mobile: boolean;
    onProgress?: (done: number, total: number) => void;
}

/**
 * Renders each pose of the current (posed) model into an image. A temporary camera is used,
 * so the live camera is never moved; only the model's own meshes are drawn.
 */
export async function captureViews(viewer: ViewerScene, model: LoadedModel, poses: readonly CapturePose[], opts: CaptureOptions): Promise<Map<string, HTMLImageElement>> {
    const scene = viewer.scene;
    const engine = scene.getEngine();
    const caps = engine.getCaps();
    // Smaller on phones (memory) and never above what the GPU can render (SPEC §7).
    const height = Math.min(opts.mobile ? CAPTURE_H_MOBILE : CAPTURE_H, caps.maxRenderTextureSize || caps.maxTextureSize);
    const samples = Math.max(1, Math.min(CAPTURE_SAMPLES, caps.maxMSAASamples || 1));
    const meshes = (model.mesh.metadata.meshes as Mesh[]).slice();
    const [r, g, b] = opts.background;

    scene.render(); // make sure the current pose is resolved before measuring
    const bounds = computeModelBounds(meshes);
    const head = headPosition(model);
    const cam = new ArcRotateCamera("referenceSheetCamera", 0, 0, 10, Vector3.Zero(), scene, false);
    cam.minZ = 0.1;
    cam.maxZ = 5000;

    const out = new Map<string, HTMLImageElement>();
    try {
        // Only the model is drawn: the screenshot renders `renderList` as the scene's mesh list,
        // and the plain capture mode removes the background image and particles.
        await viewer.withPlainCapture(new Color4(r, g, b, opts.transparent ? 0 : 1), async () => {
            for (let i = 0; i < poses.length; i++) {
                const pose = poses[i];
                if (!pose) continue;
                frame(cam, pose, bounds, head);
                const width = Math.round(height * pose.aspect);
                const dataUrl = await CreateScreenshotUsingRenderTargetAsync(engine, cam, { width, height }, "image/png", samples, true,
                    undefined, false, undefined, undefined, undefined, rtt => { rtt.renderList = meshes; });
                out.set(pose.key, await loadImage(dataUrl));
                opts.onProgress?.(i + 1, poses.length);
            }
        });
    } finally {
        cam.dispose();
    }
    return out;
}

export function loadImage(src: string, crossOrigin = false): Promise<HTMLImageElement> {
    return new Promise((resolve, reject) => {
        const img = new Image();
        if (crossOrigin) img.crossOrigin = "anonymous";
        img.onload = (): void => resolve(img);
        img.onerror = (): void => reject(new Error(`Image failed to load: ${src.slice(0, 80)}`));
        img.src = src;
    });
}
