import type { AssetContainer } from "@babylonjs/core/assetContainer";
import { MmdStandardMaterialBuilder } from "babylon-mmd/esm/Loader/mmdStandardMaterialBuilder";

import { gameOf, stageElementFor } from "../loaders/catalog";
import { loadModelContainer } from "../loaders/modelLoader";
import type { Overrides } from "../loaders/overrides";
import { ViewerMaterialBuilder } from "../loaders/viewerMaterialBuilder";
import { createCharacterMaterialCallback, stageMaterialCallback } from "../rendering/materials";
import type { LoadingStatus } from "./loadingStatus";
import type { ViewerScene } from "../scene/viewerScene";
import type { Character } from "../shared/types";
import { upstreamRes, upstreamUrl } from "../shared/upstream";
import type { Look } from "./look";
import { refreshOutfitIcons } from "./outfitIcons";
import { writeHash } from "./router";
import type { AppState } from "./state";
import type { Store } from "./store";
import type { Toaster } from "./toaster";

/**
 * Loads an upstream character outfit with its element stage (upstream createCharacter):
 * progress on the loading screen, cancellation when a newer load starts, Retry on failure.
 */
export class CharacterLoader {
    private readonly _stageBuilder = new MmdStandardMaterialBuilder();
    private _stageElement: string | null = null;
    private _generation = 0;

    public constructor(
        private readonly _viewer: ViewerScene,
        private readonly _loading: LoadingStatus,
        private readonly _look: Look,
        private readonly _store: Store<AppState>,
        private readonly _toaster: Toaster,
        private readonly _overrides: () => Overrides | null,
        /** Runs after a new model is in the scene (pose, etc.). */
        private readonly _onShown: () => void
    ) {
        this._stageBuilder.afterBuildSingleMaterial = stageMaterialCallback;
    }

    /** Makes any load in progress drop its result (e.g. when a local model is opened instead). */
    public cancel(): void {
        this._generation++;
    }

    public async load(character: Character, outfitIndex: number): Promise<void> {
        const outfit = character.outfits[outfitIndex] ?? character.outfits[0];
        if (!outfit) return;
        const gen = ++this._generation;
        const entry = outfit.entry;
        const override = this._overrides()?.models.get(entry.directory);
        const settings = this._look.preview(override?.render);
        const element = stageElementFor(character);

        this._store.set({ isLoading: true, tab: gameOf(character) });
        this._loading.displayLoadingUI();
        this._loading.setSubject(character.base.name, character.base.image ? upstreamUrl(character.base.image) : "");
        this._loading.setAccentColor(element);
        this._look.holdQuality();

        // Progress = average of the running steps (upstream updateLoadingText aggregate).
        const steps = new Map<string, number>();
        const progress = (step: string, label: string, pct: number): void => {
            steps.set(step, pct);
            const avg = [...steps.values()].reduce((a, b) => a + b, 0) / steps.size;
            this._loading.setProgress(label, Math.round(avg));
        };

        const builder = new ViewerMaterialBuilder();
        builder.prepare(override?.textureRewrite ?? []);
        builder.afterBuildSingleMaterial = createCharacterMaterialCallback(() => settings.alphaMode);

        const modelPromise = loadModelContainer({
            url: upstreamUrl(entry.directory + "/" + entry.pmx),
            scene: this._viewer.scene,
            materialBuilder: builder,
            buildSkeleton: entry.exception !== true,
            buildMorph: entry.exception !== true,
            onProgress: p => progress("model", "Loading model…", p)
        });
        progress("model", "Loading model…", 0);

        let stagePromise: Promise<AssetContainer | null> = Promise.resolve(null);
        if (element !== this._stageElement || !this._viewer.hasStage) {
            progress("stage", "Loading stage…", 0);
            stagePromise = loadModelContainer({
                url: upstreamRes(`res/stages/GenshinCharacterSphere/CharacterSphere_${element}V.pmx`),
                scene: this._viewer.scene,
                materialBuilder: this._stageBuilder,
                buildSkeleton: false,
                buildMorph: false,
                onProgress: p => progress("stage", "Loading stage…", p)
            }).catch((err: unknown) => {
                console.warn("Stage could not be loaded:", err);
                return null;
            });
        }

        const [modelResult, stage] = await Promise.all([
            modelPromise.then(c => ({ ok: true as const, c }), (err: unknown) => ({ ok: false as const, err })),
            stagePromise
        ]);

        if (gen !== this._generation) {
            // A newer selection started meanwhile: throw away what this one loaded.
            if (modelResult.ok) modelResult.c.dispose();
            stage?.dispose();
            return;
        }

        if (stage) {
            this._viewer.setStage(stage);
            this._stageElement = element;
        }
        // The background choice is kept across characters (SPEC §12.3; upstream turned the stage back on).
        this._viewer.setStageVisible(this._store.get().stageMode);

        if (!modelResult.ok) {
            const reason = modelResult.err instanceof Error ? modelResult.err.message : String(modelResult.err);
            console.error("Model load failed:", modelResult.err);
            this._store.set({ isLoading: false });
            this._loading.hideLoadingUI();
            this._toaster.show("error", `Couldn't load ${character.base.name}. ${reason}`, {
                label: "Retry",
                run: () => void this.load(character, outfitIndex)
            });
            return;
        }

        this._viewer.showModel(modelResult.c);
        this._look.useModelOverride(override?.render);
        this._look.holdQuality();
        this._onShown();

        const missing = [...builder.missingTextures];
        this._store.set({
            current: { character, outfitIndex },
            missingTextures: missing,
            isLoading: false,
            textureReportOpen: false
        });
        if (missing.length > 0) {
            console.warn(`[textures] ${character.base.name}: ${missing.length} missing`, missing);
        }
        writeHash(character.base.name, outfit.isDefault ? null : outfit.label);
        this._viewer.afterNextRender(() => this._loading.hideLoadingUI());
        void refreshOutfitIcons(this._store, this._viewer, character, entry, () => gen === this._generation);
    }
}
