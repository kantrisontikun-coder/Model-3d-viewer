import type { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { Matrix } from "@babylonjs/core/Maths/math.vector";

import type { LoadedModel } from "./viewerScene";

/** The same body point in MMD (Japanese bone names, first found wins) and VRM (humanoid names). */
export interface BoneRef {
    mmd: readonly string[];
    vrm: readonly string[];
}

export const HEAD_BONE: BoneRef = { mmd: ["頭", "首"], vrm: ["head", "neck"] };
export const CENTER_BONE: BoneRef = { mmd: ["センター"], vrm: ["hips"] };

/** World position of a body point of the shown model, or null when the model has no such bone. */
export function bonePosition(model: LoadedModel, ref: BoneRef): Vector3 | null {
    if (model.mmdModel) {
        for (const name of ref.mmd) {
            const bone = model.mmdModel.runtimeBones.find(b => b.name === name);
            if (!bone) continue;
            const m = new Matrix();
            bone.getWorldMatrixToRef(m).multiplyToRef(model.mesh.getWorldMatrix(), m);
            return m.getTranslation();
        }
        return null;
    }
    for (const name of ref.vrm) {
        const node = model.humanoid?.get(name);
        if (node) return node.computeWorldMatrix(true).getTranslation();
    }
    return null;
}
