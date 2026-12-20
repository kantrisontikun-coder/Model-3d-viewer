// glTF loader + the extensions VRM files use for their fallback materials. Imported with import()
// on the first .vrm, so the start-up download does not grow (AGENTS.md §2.3, ADR 0004).
import "@babylonjs/loaders/glTF/glTFFileLoader";
import "@babylonjs/loaders/glTF/2.0/glTFLoader";
import "@babylonjs/loaders/glTF/2.0/Extensions/KHR_materials_unlit";
import "@babylonjs/loaders/glTF/2.0/Extensions/KHR_materials_emissive_strength";
import "@babylonjs/loaders/glTF/2.0/Extensions/KHR_texture_transform";

import type { AssetContainer } from "@babylonjs/core/assetContainer";
import { LoadAssetContainerAsync } from "@babylonjs/core/Loading/sceneLoader";
import type { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import type { Scene } from "@babylonjs/core/scene";

import type { VrmPlacement } from "../scene/viewerScene";
import type { GltfMaterialJson, VrmToon } from "./vrmToon";
import { readToonMaterials } from "./vrmToon";

export { applyVrmToon } from "./vrmToon";

/** What we need from a VRM file's glTF JSON (VRM 0.x `VRM` or VRM 1.0 `VRMC_vrm` extension). */
export interface VrmInfo {
    version: 0 | 1;
    /** Model name from the VRM meta, if any. */
    title: string;
    /** Humanoid bone name (e.g. "hips") → glTF node index. */
    humanBones: Map<string, number>;
    /** MToon settings by glTF material index (null = not an MToon material). */
    toon: (VrmToon | null)[];
}

interface GltfJson {
    materials?: GltfMaterialJson[];
    extensions?: {
        VRM?: {
            meta?: { title?: string };
            humanoid?: { humanBones?: { bone?: string; node?: number }[] };
            materialProperties?: Parameters<typeof readToonMaterials>[1];
        };
        VRMC_vrm?: { meta?: { name?: string }; humanoid?: { humanBones?: Record<string, { node?: number }> } };
    };
}

/** Reads the JSON chunk of a .vrm (binary glTF) file. Throws a readable error for other files. */
export function readVrmInfo(data: Uint8Array): VrmInfo {
    const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
    if (data.byteLength < 20 || view.getUint32(0, true) !== 0x46546c67) throw new Error("This is not a VRM file (no binary glTF header).");
    const jsonLength = view.getUint32(12, true);
    if (view.getUint32(16, true) !== 0x4e4f534a) throw new Error("This VRM file has no JSON chunk.");
    const json = JSON.parse(new TextDecoder().decode(data.subarray(20, 20 + jsonLength))) as GltfJson;
    const bones = new Map<string, number>();
    const v1 = json.extensions?.VRMC_vrm;
    if (v1) {
        for (const [name, bone] of Object.entries(v1.humanoid?.humanBones ?? {})) {
            if (typeof bone.node === "number") bones.set(name, bone.node);
        }
        return { version: 1, title: v1.meta?.name ?? "", humanBones: bones, toon: readToonMaterials(json.materials ?? [], null) };
    }
    const v0 = json.extensions?.VRM;
    if (v0) {
        for (const bone of v0.humanoid?.humanBones ?? []) {
            if (bone.bone && typeof bone.node === "number") bones.set(bone.bone, bone.node);
        }
        return { version: 0, title: v0.meta?.title ?? "", humanBones: bones, toon: readToonMaterials(json.materials ?? [], v0.materialProperties ?? []) };
    }
    throw new Error("This file has no VRM data. Only .vrm avatars (VRM 0.x or 1.0) are supported.");
}

export async function loadVrmContainer(data: Uint8Array, scene: Scene, onProgress?: (percent: number) => void): Promise<AssetContainer> {
    return await LoadAssetContainerAsync(data, scene, {
        pluginExtension: ".glb",
        onProgress: (e): void => {
            if (onProgress && e.lengthComputable && e.total > 0) onProgress(Math.floor(e.loaded * 100 / e.total));
        }
    });
}

/** glTF node index of a node the loader created (it records "/nodes/<index>" pointers). */
function nodeIndex(node: TransformNode): number | null {
    const pointers = (node as unknown as { _internalMetadata?: { gltf?: { pointers?: string[] } } })._internalMetadata?.gltf?.pointers;
    for (const p of pointers ?? []) {
        const m = /^\/nodes\/(\d+)$/.exec(p);
        if (m?.[1]) return Number(m[1]);
    }
    return null;
}

/**
 * How to show the model: VRM 1.0 faces +Z in glTF and VRM 0.x faces −Z; after Babylon's
 * handedness conversion that means VRM 1.0 needs a half turn to face the camera like MMD models.
 */
export function vrmPlacement(info: VrmInfo): VrmPlacement {
    return {
        rotateY: info.version === 1 ? Math.PI : 0,
        humanoid: (container): Map<string, TransformNode> => {
            const byIndex = new Map<number, TransformNode>();
            for (const node of container.transformNodes) {
                const i = nodeIndex(node);
                if (i !== null) byIndex.set(i, node);
            }
            const out = new Map<string, TransformNode>();
            for (const [name, index] of info.humanBones) {
                const node = byIndex.get(index);
                if (node) out.set(name, node);
            }
            return out;
        }
    };
}
