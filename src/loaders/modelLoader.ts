import type { AssetContainer } from "@babylonjs/core/assetContainer";
import { LoadAssetContainerAsync } from "@babylonjs/core/Loading/sceneLoader";
import type { Scene } from "@babylonjs/core/scene";
import type { IMmdMaterialBuilder } from "babylon-mmd/esm/Loader/IMmdMaterialBuilder";

export interface ModelLoadOptions {
    url: string;
    scene: Scene;
    materialBuilder: IMmdMaterialBuilder;
    /** Upstream `exception` flag → no skeleton/morph (sceneBuilder.ts:183-185). Stages also use false. */
    buildSkeleton: boolean;
    buildMorph: boolean;
    onProgress?: (percent: number) => void;
}

/** Thrown when a newer load superseded this one; callers should ignore it quietly. */
export class LoadCancelledError extends Error {
    public constructor() {
        super("Load cancelled");
        this.name = "LoadCancelledError";
    }
}

/**
 * Loads a PMX/PMD/BPMX model into an AssetContainer (not yet added to the scene).
 * babylon-mmd resolves the promise only after all textures finished (or failed) loading.
 */
export async function loadModelContainer(opts: ModelLoadOptions): Promise<AssetContainer> {
    return await LoadAssetContainerAsync(opts.url, opts.scene, {
        onProgress: (e): void => {
            if (opts.onProgress && e.lengthComputable && e.total > 0) {
                opts.onProgress(Math.floor(e.loaded * 100 / e.total));
            }
        },
        pluginOptions: {
            mmdmodel: {
                loggingEnabled: true,
                materialBuilder: opts.materialBuilder,
                buildSkeleton: opts.buildSkeleton,
                buildMorph: opts.buildMorph
            }
        }
    });
}
