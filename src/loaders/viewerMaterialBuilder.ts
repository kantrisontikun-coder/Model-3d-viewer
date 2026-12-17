import type { AssetContainer } from "@babylonjs/core/assetContainer";
import type { BaseTexture } from "@babylonjs/core/Materials/Textures/baseTexture";
import type { Material } from "@babylonjs/core/Materials/material";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import type { ISceneLoaderProgressEvent } from "@babylonjs/core/Loading/sceneLoader";
import type { Nullable } from "@babylonjs/core/types";
import type { Scene } from "@babylonjs/core/scene";
import type { MaterialInfo, ReferencedMesh, TextureInfo } from "babylon-mmd/esm/Loader/IMmdMaterialBuilder";
import type { MmdStandardMaterial } from "babylon-mmd/esm/Loader/mmdStandardMaterial";
import { MmdStandardMaterialBuilder } from "babylon-mmd/esm/Loader/mmdStandardMaterialBuilder";
import { PmxObject } from "babylon-mmd/esm/Loader/Parser/pmxObject";
import type { ReferenceFileResolver } from "babylon-mmd/esm/Loader/referenceFileResolver";
import type { IArrayBufferFile } from "babylon-mmd/esm/Loader/referenceFileResolver";
import type { ILogger } from "babylon-mmd/esm/Loader/Parser/ILogger";

import type { MissingTexture } from "../shared/types";
import type { TextureRewriteRule } from "./overrides";
import { rewriteTexturePath } from "./textureRewrite";

/**
 * MmdStandardMaterialBuilder with two additions (SPEC §3.5):
 *  1. explicit per-model texture path rewrites from overrides.json (fixes Lucielle, audit §3);
 *  2. a record of every texture the PMX declared but that failed to load, so the UI can warn
 *     instead of silently showing a white model.
 *
 * One builder instance is used for one model load at a time: `prepare()` before each load.
 */
export class ViewerMaterialBuilder extends MmdStandardMaterialBuilder {
    private _rules: readonly TextureRewriteRule[] = [];
    private _missing: MissingTexture[] = [];
    private _rootUrl = "";

    /** Call before loading a model. */
    public prepare(rules: readonly TextureRewriteRule[]): void {
        this._rules = rules;
        this._missing = [];
    }

    /** Textures that failed during the last load. */
    public get missingTextures(): readonly MissingTexture[] {
        return this._missing;
    }

    public override buildMaterials(
        uniqueId: number,
        materialsInfo: readonly MaterialInfo[],
        texturesInfo: readonly TextureInfo[],
        imagePathTable: readonly string[],
        rootUrl: string,
        fileRootId: string,
        referenceFiles: readonly File[] | readonly IArrayBufferFile[],
        referencedMeshes: (readonly ReferencedMesh[])[],
        meshes: Mesh[],
        scene: Scene,
        assetContainer: Nullable<AssetContainer>,
        textureNameMap: Nullable<Map<BaseTexture, string>>,
        logger: ILogger,
        onTextureLoadProgress?: (event: ISceneLoaderProgressEvent) => void,
        onTextureLoadComplete?: () => void
    ): Material[] {
        this._rootUrl = rootUrl;
        const table = this._rules.length > 0
            ? imagePathTable.map(p => rewriteTexturePath(p, this._rules))
            : imagePathTable;
        return super.buildMaterials(
            uniqueId, materialsInfo, texturesInfo, table, rootUrl, fileRootId, referenceFiles,
            referencedMeshes, meshes, scene, assetContainer, textureNameMap, logger,
            onTextureLoadProgress, onTextureLoadComplete
        );
    }

    public override loadDiffuseTexture(
        uniqueId: number, material: MmdStandardMaterial, materialInfo: MaterialInfo, imagePathTable: readonly string[],
        textureInfo: Nullable<TextureInfo>, scene: Scene, assetContainer: Nullable<AssetContainer>, rootUrl: string,
        referenceFileResolver: ReferenceFileResolver, logger: ILogger, onTextureLoadComplete?: () => void
    ): Promise<void> {
        const path = imagePathTable[textureInfo?.imagePathIndex ?? -1];
        return super.loadDiffuseTexture(uniqueId, material, materialInfo, imagePathTable, textureInfo, scene,
            assetContainer, rootUrl, referenceFileResolver, logger, onTextureLoadComplete)
            .then(() => {
                if (path !== undefined && material.diffuseTexture === null) this._record("diffuse", material, path);
            });
    }

    public override loadSphereTexture(
        uniqueId: number, material: MmdStandardMaterial, materialInfo: MaterialInfo, imagePathTable: readonly string[],
        textureInfo: Nullable<TextureInfo>, scene: Scene, assetContainer: Nullable<AssetContainer>, rootUrl: string,
        referenceFileResolver: ReferenceFileResolver, logger: ILogger, onTextureLoadComplete?: () => void
    ): Promise<void> {
        const path = materialInfo.sphereTextureMode !== PmxObject.Material.SphereTextureMode.Off
            ? imagePathTable[textureInfo?.imagePathIndex ?? -1]
            : undefined;
        return super.loadSphereTexture(uniqueId, material, materialInfo, imagePathTable, textureInfo, scene,
            assetContainer, rootUrl, referenceFileResolver, logger, onTextureLoadComplete)
            .then(() => {
                if (path !== undefined && material.sphereTexture === null) this._record("sphere", material, path);
            });
    }

    public override loadToonTexture(
        uniqueId: number, material: MmdStandardMaterial, materialInfo: MaterialInfo, imagePathTable: readonly string[],
        textureInfo: Nullable<TextureInfo>, scene: Scene, assetContainer: Nullable<AssetContainer>, rootUrl: string,
        referenceFileResolver: ReferenceFileResolver, logger: ILogger, onTextureLoadComplete?: () => void
    ): Promise<void> {
        const path = materialInfo.isSharedToonTexture ? undefined : imagePathTable[textureInfo?.imagePathIndex ?? -1];
        return super.loadToonTexture(uniqueId, material, materialInfo, imagePathTable, textureInfo, scene,
            assetContainer, rootUrl, referenceFileResolver, logger, onTextureLoadComplete)
            .then(() => {
                if (path !== undefined && material.toonTexture === null) this._record("toon", material, path);
            });
    }

    private _record(kind: MissingTexture["kind"], material: MmdStandardMaterial, path: string): void {
        const url = this._rootUrl + path.replace(/\\/g, "/");
        if (this._missing.some(m => m.url === url && m.kind === kind)) return;
        this._missing.push({ kind, material: material.name, url });
    }
}
