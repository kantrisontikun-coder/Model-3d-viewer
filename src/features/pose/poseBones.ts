import { Matrix, Quaternion } from "@babylonjs/core/Maths/math.vector";
import type { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { Space } from "@babylonjs/core/Maths/math.axis";
import type { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import type { IMmdRuntimeBone } from "babylon-mmd/esm/Runtime/IMmdRuntimeBone";

import type { LoadedModel } from "../../scene/viewerScene";
import { POSABLE_BONE_NAMES, POSABLE_VRM_BONES } from "./posableBones";

/** One joint with a pose handle. Rotations come from the handle's world rotation (the gizmo). */
export interface PoseBone {
    readonly name: string;
    /** World position of the joint (handle position). */
    positionToRef(out: Vector3): void;
    /** World rotation for the handle, or false when the handle should stay world-aligned. */
    rotationToRef(out: Quaternion): boolean;
    /** Drag starts with the handle at `handle` (world rotation). */
    beginDrag(handle: Quaternion): void;
    /** The handle was turned to `handle` (world rotation): turn the joint the same way. */
    drag(handle: Quaternion): void;
}

/** The posable joints of a model and how to put them all back. */
export interface PoseRig {
    bones: PoseBone[];
    /** True: the gizmo turns with the joint (MMD). False: world axes (VRM, mirrored glTF frames). */
    alignGizmo: boolean;
    reset(): void;
}

const tmpM = new Matrix();
const tmpQ = new Quaternion();

/**
 * MMD joints, same maths as the upstream PoseController (sceneBuilder.ts:617-640):
 * L_new = W_new × P⁻¹ with rotation matrices, applied in the bone's LOCAL space.
 */
function mmdBone(bone: IMmdRuntimeBone, model: LoadedModel): PoseBone {
    const parentInv = new Matrix();
    const world = (out: Matrix): Matrix => bone.getWorldMatrixToRef(out).multiplyToRef(model.mesh.getWorldMatrix(), out);
    return {
        name: bone.name,
        positionToRef: out => { world(tmpM).getTranslationToRef(out); },
        rotationToRef: out => { Quaternion.FromRotationMatrixToRef(world(tmpM), out); return true; },
        beginDrag: () => {
            const parent = bone.parentBone;
            if (parent) parent.getWorldMatrixToRef(tmpM).multiplyToRef(model.mesh.getWorldMatrix(), tmpM);
            else tmpM.copyFrom(model.mesh.getWorldMatrix());
            Quaternion.FromRotationMatrixToRef(tmpM, tmpQ);
            tmpQ.normalize();
            Matrix.FromQuaternionToRef(tmpQ, parentInv);
            parentInv.invert();
        },
        drag: handle => {
            const m = new Matrix();
            Matrix.FromQuaternionToRef(handle, m);
            m.multiplyToRef(parentInv, m);
            const q = Quaternion.FromRotationMatrix(m).normalize();
            bone.linkedBone.setRotationQuaternion(q, Space.LOCAL);
        }
    };
}

/** Rotation part of a world matrix, keeping a mirror (glTF's left-handed root has scale z = −1). */
function rotationPart(node: TransformNode | null, out: Matrix): Matrix {
    if (!node) return Matrix.IdentityToRef(out);
    out.copyFrom(node.computeWorldMatrix(true));
    out.setTranslationFromFloats(0, 0, 0);
    return out;
}

/**
 * VRM (glTF) joints. Their parent frames include the glTF handedness mirror, so a world rotation
 * cannot be turned into a local quaternion directly. Instead the handle's world-space change D is
 * moved into the parent frame (P × D × P⁻¹, a proper rotation even when P mirrors) and applied on
 * top of the rotation the joint had when the drag started (Babylon's row-vector order).
 */
function vrmBone(name: string, node: TransformNode): PoseBone {
    const start = new Matrix();
    const handleStartInv = new Matrix();
    const parent = new Matrix();
    const parentInv = new Matrix();
    node.rotationQuaternion ??= Quaternion.FromEulerVector(node.rotation);
    return {
        name,
        positionToRef: out => { node.computeWorldMatrix(true).getTranslationToRef(out); },
        rotationToRef: () => false,
        beginDrag: handle => {
            Matrix.FromQuaternionToRef(node.rotationQuaternion ?? Quaternion.Identity(), start);
            Matrix.FromQuaternionToRef(handle, handleStartInv);
            handleStartInv.invert();
            rotationPart(node.parent as TransformNode | null, parent);
            parent.invertToRef(parentInv);
        },
        drag: handle => {
            const delta = new Matrix();
            Matrix.FromQuaternionToRef(handle, delta);
            handleStartInv.multiplyToRef(delta, delta); // D = R(q0)⁻¹ × R(q1)
            parent.multiplyToRef(delta, delta);
            delta.multiplyToRef(parentInv, delta); // P × D × P⁻¹
            start.multiplyToRef(delta, delta); // L0 × (P D P⁻¹)
            const q = Quaternion.FromRotationMatrix(delta).normalize();
            node.rotationQuaternion = q;
        }
    };
}

/** Builds the pose rig of a model, or null when it has no posable joints. */
export function createPoseRig(model: LoadedModel): PoseRig | null {
    const mmd = model.mmdModel;
    if (mmd) {
        const bones = mmd.runtimeBones.filter(b => POSABLE_BONE_NAMES.includes(b.name)).map(b => mmdBone(b, model));
        if (bones.length === 0) return null;
        return {
            bones,
            alignGizmo: true,
            // Rest translation + identity rotation on every bone (as MmdModel._resetPose).
            reset: (): void => {
                const identity = Quaternion.Identity();
                for (const rb of mmd.runtimeBones) {
                    const bone = rb.linkedBone;
                    bone.position = bone.getRestMatrix().getTranslation();
                    bone.setRotationQuaternion(identity, Space.LOCAL);
                }
            }
        };
    }
    const humanoid = model.humanoid;
    if (!humanoid) return null;
    const rest = new Map<TransformNode, Quaternion>();
    for (const node of humanoid.values()) {
        node.rotationQuaternion ??= Quaternion.FromEulerVector(node.rotation);
        rest.set(node, node.rotationQuaternion.clone());
    }
    const bones: PoseBone[] = [];
    for (const name of POSABLE_VRM_BONES) {
        const node = humanoid.get(name);
        if (node) bones.push(vrmBone(name, node));
    }
    if (bones.length === 0) return null;
    return {
        bones,
        alignGizmo: false,
        reset: (): void => {
            for (const [node, q] of rest) node.rotationQuaternion = q.clone();
        }
    };
}
