/**
 * Curated humanoid subset of MMD bone names that get a pose handle (upstream sceneBuilder.ts:517-523).
 * Kept apart from the pose controller so the app can tell whether a model is posable without
 * loading the gizmo code.
 */
export const POSABLE_BONE_NAMES: readonly string[] = [
    "センター", "上半身", "上半身2", "下半身", "首", "頭",
    "左肩", "左腕", "左ひじ", "左手首",
    "右肩", "右腕", "右ひじ", "右手首",
    "左足", "左ひざ", "左足首",
    "右足", "右ひざ", "右足首"
];

/** The same joints as VRM humanoid bone names (VRM 0.x and 1.0 share these). */
export const POSABLE_VRM_BONES: readonly string[] = [
    "hips", "spine", "chest", "neck", "head",
    "leftShoulder", "leftUpperArm", "leftLowerArm", "leftHand",
    "rightShoulder", "rightUpperArm", "rightLowerArm", "rightHand",
    "leftUpperLeg", "leftLowerLeg", "leftFoot",
    "rightUpperLeg", "rightLowerLeg", "rightFoot"
];
