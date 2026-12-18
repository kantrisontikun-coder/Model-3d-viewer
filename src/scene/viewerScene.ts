import type { AssetContainer } from "@babylonjs/core/assetContainer";
import { ArcRotateCamera } from "@babylonjs/core/Cameras/arcRotateCamera";
import type { AbstractEngine } from "@babylonjs/core/Engines/abstractEngine";
import { Layer } from "@babylonjs/core/Layers/layer";
import { DirectionalLight } from "@babylonjs/core/Lights/directionalLight";
import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight";
import { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import { Color3, Color4 } from "@babylonjs/core/Maths/math.color";
import { Matrix, Vector3 } from "@babylonjs/core/Maths/math.vector";
import { CreateGround } from "@babylonjs/core/Meshes/Builders/groundBuilder";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import type { ParticleSystem } from "@babylonjs/core/Particles/particleSystem";
import { Scene } from "@babylonjs/core/scene";
import { ShadowOnlyMaterial } from "@babylonjs/materials/shadowOnly/shadowOnlyMaterial";
import type { MmdStandardMaterial } from "babylon-mmd/esm/Loader/mmdStandardMaterial";
import type { MmdMesh } from "babylon-mmd/esm/Runtime/mmdMesh";
import type { MmdModel } from "babylon-mmd/esm/Runtime/mmdModel";
import { MmdRuntime } from "babylon-mmd/esm/Runtime/mmdRuntime";

import { upstreamRes } from "../shared/upstream";
import { CameraViews } from "./cameraViews";
import { createStageParticles } from "./particles";

/** Default orbit camera pose (upstream sceneBuilder.ts:219-238). */
const CAMERA_TARGET = new Vector3(0, 10, 0);
const CAMERA_POSITION = new Vector3(0, 10, -30);

/** A character model currently in the scene. */
export interface LoadedModel {
    container: AssetContainer;
    mesh: MmdMesh;
    mmdModel: MmdModel | null;
    materials: MmdStandardMaterial[];
}

/**
 * Scene, camera, lights, shadows, ground, background layer, particles and stage sphere,
 * ported from upstream sceneBuilder.ts with the same values. No motion/physics (SPEC §0).
 */
export class ViewerScene {
    public readonly scene: Scene;
    public readonly camera: ArcRotateCamera;
    public readonly hemiLight: HemisphericLight;
    public readonly dirLight: DirectionalLight;
    /** Camera pill: fixed sides + orthographic mode (SPEC §12.4). */
    public readonly views: CameraViews;
    private readonly _shadow: ShadowGenerator;
    private readonly _root: TransformNode;
    private readonly _runtime: MmdRuntime;
    private readonly _particles: ParticleSystem;
    private readonly _layer: Layer;
    private readonly _lightBg: Texture;
    private readonly _darkBg: Texture;
    private readonly _resizeObserver: ResizeObserver;
    private _model: LoadedModel | null = null;
    private _stage: AssetContainer | null = null;
    private _stageVisible = true;
    private _dark = true;
    private _captureQueue: Promise<void> = Promise.resolve();

    public constructor(engine: AbstractEngine, private readonly _canvas: HTMLCanvasElement, private readonly _isMobile: boolean) {
        const scene = this.scene = new Scene(engine);
        scene.clearColor = new Color4(0.001, 0.001, 0.001, 1);
        scene.skipPointerMovePicking = true;

        this._root = new TransformNode("mmdRoot", scene);

        const cam = this.camera = new ArcRotateCamera("arcRotateCamera", 0, 0, 30, CAMERA_TARGET.clone(), scene);
        cam.maxZ = 5000;
        cam.setPosition(CAMERA_POSITION.clone());
        cam.attachControl(_canvas, false);
        cam.inertia = 0.8;
        cam.speed = 0.5;
        cam.panningSensibility = 500;
        cam.zoomToMouseLocation = true;
        cam.wheelDeltaPercentage = 0.1;
        cam.upperRadiusLimit = 100;
        cam.lowerRadiusLimit = 1;
        if (_isMobile) cam.pinchDeltaPercentage = 0.002;
        scene.activeCamera = cam;
        this.views = new CameraViews(scene, cam);

        // Lights (intensities are set by rendering/lighting.ts from the settings chain).
        const hemi = this.hemiLight = new HemisphericLight("HemisphericLight", new Vector3(0, 1, 0), scene);
        hemi.specular = new Color3(0, 0, 0);
        hemi.groundColor = new Color3(1, 1, 1);
        const dir = this.dirLight = new DirectionalLight("DirectionalLight", new Vector3(0.5, -1, 1), scene);
        dir.autoCalcShadowZBounds = false;
        dir.autoUpdateExtends = false;
        dir.shadowMaxZ = 20;
        dir.shadowMinZ = -15;
        dir.orthoTop = 18;
        dir.orthoBottom = -3;
        dir.orthoLeft = -10;
        dir.orthoRight = 10;
        dir.shadowOrthoScale = 0;

        const shadow = this._shadow = new ShadowGenerator(1024, dir, true);
        shadow.usePercentageCloserFiltering = true;
        shadow.forceBackFacesOnly = true;
        shadow.filteringQuality = ShadowGenerator.QUALITY_MEDIUM;
        shadow.frustumEdgeFalloff = 0.1;

        this._particles = createStageParticles(scene);

        const ground = CreateGround("ground1", { width: 50, height: 50, subdivisions: 2, updatable: false }, scene);
        const groundMat = new ShadowOnlyMaterial("shadowOnly", scene);
        groundMat.activeLight = dir;
        groundMat.alpha = 0.4;
        ground.material = groundMat;
        ground.receiveShadows = true;
        ground.parent = this._root;

        this._runtime = new MmdRuntime(scene);
        this._runtime.register(scene);

        // Background layer (upstream sceneBuilder.ts:899-966).
        this._layer = new Layer("background", upstreamRes("res/stages/hoyo.png"), scene, true, new Color4(1, 1, 1, 1));
        this._lightBg = new Texture(upstreamRes("res/stages/hoyo.png"), scene, true);
        this._darkBg = new Texture(upstreamRes("res/stages/hoyo_dark.png"), scene, true);
        this._layer.texture = this._darkBg;
        this._resizeObserver = new ResizeObserver(() => this._fitBackground());
        this._resizeObserver.observe(_canvas);
    }

    public get isDark(): boolean {
        return this._dark;
    }

    public get model(): LoadedModel | null {
        return this._model;
    }

    /** Upstream setDarkMode (sceneBuilder.ts:1857-1866). */
    public setDarkMode(dark: boolean): void {
        this._dark = dark;
        this._layer.texture = dark ? this._darkBg : this._lightBg;
        this.scene.clearColor = dark ? new Color4(0.001, 0.001, 0.001, 1) : new Color4(1, 1, 1, 1);
        this._fitBackground();
    }

    /** Front, full-body view (double click/tap, SPEC §4.4). */
    public resetCamera(): void {
        this.camera.setTarget(CAMERA_TARGET.clone());
        this.camera.setPosition(CAMERA_POSITION.clone());
    }

    /** Upstream canvas double-click detection (sceneBuilder.ts:1775-1784): two clicks within 300 ms. */
    public onDoubleTap(cb: () => void): void {
        let last = -Infinity;
        this._canvas.addEventListener("click", () => {
            const now = performance.now();
            if (now - last > 300) {
                last = now;
                return;
            }
            last = -Infinity;
            cb();
        });
    }

    /** Adds a loaded character to the scene and replaces the previous one. */
    public showModel(container: AssetContainer): LoadedModel {
        this.disposeModel();
        container.addAllToScene();
        const mesh = container.rootNodes[0] as MmdMesh;
        mesh.parent = this._root;
        const subMeshes = mesh.metadata.meshes as Mesh[];
        this._shadow.addShadowCaster(mesh);
        for (const m of subMeshes) m.receiveShadows = true;

        // The skeleton lives on the sub-meshes and in metadata; the root mesh's own `.skeleton` is
        // always null, so checking that skipped the runtime for every model. Without the runtime,
        // Babylon's default skeleton update breaks models whose bones list a child before its
        // parent (Mint swimsuit: elbow 30/31 → parent 64/66 → NaN forearms, hands vanish).
        let mmdModel: MmdModel | null = null;
        if (mesh.metadata.skeleton) {
            try {
                mmdModel = this._runtime.createMmdModel(mesh);
                // IK off from the start: v1 has no motions, so IK only re-solves the rest pose, and
                // for some models it folds the knees backwards through the clothes (local model
                // 红蔷薇 from aplaybox; pose mode, which already turned IK off, showed it correctly).
                mmdModel.ikSolverStates.fill(0);
            } catch (err) {
                console.error("Failed to create MMD model (continuing without runtime):", err);
            }
        }
        const materials = container.materials.filter((m): m is MmdStandardMaterial => "renderOutline" in m);
        this._model = { container, mesh, mmdModel, materials };
        this._placeLightAtBody();
        return this._model;
    }

    public disposeModel(): void {
        const m = this._model;
        if (!m) return;
        this._model = null;
        if (m.mmdModel) this._runtime.destroyMmdModel(m.mmdModel);
        this._shadow.removeShadowCaster(m.mesh);
        m.container.dispose();
    }

    /** Replaces the element stage sphere. `null` removes it. */
    public setStage(container: AssetContainer | null): void {
        if (this._stage) this._stage.dispose();
        this._stage = container;
        if (container) {
            container.addAllToScene();
            const root = container.rootNodes[0] as TransformNode | undefined;
            if (root) {
                root.parent = this._root;
                root.setEnabled(this._stageVisible);
            }
        }
        this._updateParticles();
    }

    public get hasStage(): boolean {
        return this._stage !== null;
    }

    /** Upstream toggleCharScreenMode visibility part (sceneBuilder.ts:1956-1968). */
    public setStageVisible(visible: boolean): void {
        this._stageVisible = visible;
        const root = this._stage?.rootNodes[0] as TransformNode | undefined;
        root?.setEnabled(visible);
        this._updateParticles();
    }

    /** Runs `cb` once after the next frame was rendered (used to hide the loading screen). */
    /**
     * Runs a snapshot job (outfit picture, reference sheet) on a plain background: hides the
     * background image and particles and sets a solid clear colour. Babylon's render-target
     * screenshot renders the normal scene, so this must be done on the scene itself. Jobs run one
     * at a time — two overlapping screenshots would fight over the scene and the engine size.
     */
    public withPlainCapture<T>(clear: Color4, job: () => Promise<T>): Promise<T> {
        const run = async (): Promise<T> => {
            const scene = this.scene;
            const prev = { clear: scene.clearColor.clone(), layer: this._layer.isEnabled, particles: scene.particlesEnabled };
            scene.clearColor = clear;
            this._layer.isEnabled = false;
            scene.particlesEnabled = false;
            try {
                return await job();
            } finally {
                scene.clearColor = prev.clear;
                this._layer.isEnabled = prev.layer;
                scene.particlesEnabled = prev.particles;
            }
        };
        const result = this._captureQueue.then(run, run);
        this._captureQueue = result.then(() => undefined, () => undefined);
        return result;
    }

    public afterNextRender(cb: () => void): void {
        this.scene.onAfterRenderObservable.addOnce(() => cb());
    }

    public dispose(): void {
        this._resizeObserver.disconnect();
        this.scene.dispose();
    }

    private _updateParticles(): void {
        // Particles run on desktop only, while the stage is shown (upstream sceneBuilder.ts:445).
        const on = !this._isMobile && this._stage !== null && this._stageVisible;
        if (on && !this._particles.isStarted()) this._particles.start();
        if (!on && this._particles.isStarted()) this._particles.stop();
    }

    /** Directional light follows the model's center bone once (upstream sceneBuilder.ts:841-845). */
    private _placeLightAtBody(): void {
        const model = this._model;
        if (!model?.mmdModel) return;
        const body = model.mmdModel.runtimeBones.find(b => b.name === "センター");
        if (!body) return;
        const mesh = model.mesh;
        this.scene.onBeforeRenderObservable.addOnce(() => {
            const m = new Matrix();
            body.getWorldMatrixToRef(m).multiplyToRef(mesh.getWorldMatrix(), m);
            m.getTranslationToRef(this.dirLight.position);
            this.dirLight.position.y -= 10;
        });
    }

    /** Cover-fit the square background images (upstream coverTextureUVs + ResizeObserver). */
    private _fitBackground(): void {
        const aspect = this._canvas.width / Math.max(1, this._canvas.height);
        const layer = this._layer;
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
}
