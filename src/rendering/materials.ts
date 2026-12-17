import { Material } from "@babylonjs/core/Materials/material";
import type { Texture } from "@babylonjs/core/Materials/Textures/texture";
import { Color3, Color4 } from "@babylonjs/core/Maths/math.color";
import type { Nullable } from "@babylonjs/core/types";
import type { MmdStandardMaterial } from "babylon-mmd/esm/Loader/mmdStandardMaterial";

import type { AlphaMode, RenderSettings } from "../shared/renderSettings";

/** Values captured right after babylon-mmd built a material, so settings can be re-applied any time. */
interface MaterialOriginal {
    diffuse: Color3;
    ambient: Color3;
    specular: Color3;
    outlineWidth: number;
    renderOutline: boolean;
    toonTexture: Nullable<Texture>;
    transparencyMode: Nullable<number>;
    useAlphaFromDiffuseTexture: boolean;
    diffuseHasAlpha: boolean;
    forceDepthWrite: boolean;
    alphaCutOff: number;
}

const originals = new WeakMap<MmdStandardMaterial, MaterialOriginal>();
/** Materials whose sphere colour multiplier we enabled (it compiles an extra shader define). */
const sphereColorEnabled = new WeakSet<MmdStandardMaterial>();

function capture(m: MmdStandardMaterial): MaterialOriginal {
    let o = originals.get(m);
    if (!o) {
        o = {
            diffuse: m.diffuseColor.clone(),
            ambient: m.ambientColor.clone(),
            specular: m.specularColor.clone(),
            outlineWidth: m.outlineWidth,
            renderOutline: m.renderOutline,
            toonTexture: m.toonTexture,
            transparencyMode: m.transparencyMode,
            useAlphaFromDiffuseTexture: m.useAlphaFromDiffuseTexture,
            diffuseHasAlpha: m.diffuseTexture?.hasAlpha ?? false,
            forceDepthWrite: m.forceDepthWrite,
            alphaCutOff: m.alphaCutOff
        };
        originals.set(m, o);
    }
    return o;
}

/**
 * Character material callback. Captures babylon-mmd's own result, then applies the model's
 * initial alpha mode. "classic" reproduces upstream sceneBuilder.materials.ts:6-18 exactly.
 */
export function createCharacterMaterialCallback(getAlphaMode: () => AlphaMode): (m: MmdStandardMaterial) => void {
    return (m): void => {
        capture(m);
        applyAlphaMode(m, getAlphaMode());
    };
}

/** Stage sphere materials: upstream afterBuildSingleMaterialSt (sceneBuilder.materials.ts:20-32). */
export function stageMaterialCallback(m: MmdStandardMaterial): void {
    m.forceDepthWrite = true;
    m.specularColor = Color3.Black();
    if (m.diffuseTexture) {
        m.diffuseTexture.hasAlpha = true;
        m.useAlphaFromDiffuseTexture = true;
    }
    if (m.transparencyMode === Material.MATERIAL_ALPHABLEND) {
        m.transparencyMode = Material.MATERIAL_ALPHATESTANDBLEND;
        m.alphaCutOff = 0.01;
    }
}

function applyAlphaMode(m: MmdStandardMaterial, mode: AlphaMode): void {
    const o = capture(m);
    // Start from babylon-mmd's evaluated state, then apply the mode.
    m.transparencyMode = o.transparencyMode;
    m.useAlphaFromDiffuseTexture = o.useAlphaFromDiffuseTexture;
    m.forceDepthWrite = o.forceDepthWrite;
    m.alphaCutOff = o.alphaCutOff;
    if (m.diffuseTexture) m.diffuseTexture.hasAlpha = o.diffuseHasAlpha;

    switch (mode) {
        case "classic":
            m.forceDepthWrite = true;
            m.useAlphaFromDiffuseTexture = true;
            if (m.diffuseTexture) m.diffuseTexture.hasAlpha = true;
            if (m.transparencyMode === Material.MATERIAL_ALPHABLEND) {
                m.transparencyMode = Material.MATERIAL_ALPHATESTANDBLEND;
                m.alphaCutOff = 0.01;
            }
            break;
        case "auto":
            break;
        case "opaque":
            m.transparencyMode = Material.MATERIAL_OPAQUE;
            m.useAlphaFromDiffuseTexture = false;
            break;
        case "blend":
            m.transparencyMode = Material.MATERIAL_ALPHABLEND;
            m.useAlphaFromDiffuseTexture = true;
            break;
        case "test":
            m.transparencyMode = Material.MATERIAL_ALPHATEST;
            m.useAlphaFromDiffuseTexture = true;
            m.alphaCutOff = 0.5;
            break;
    }
}

/**
 * Material Normalizer (SPEC §3.3): re-applies per-model / device settings to every character
 * material without reloading. Only touches values that differ from the originals, so the
 * classic look stays byte-for-byte upstream.
 */
export function applyMaterialSettings(materials: readonly MmdStandardMaterial[], s: RenderSettings): void {
    for (const m of materials) {
        const o = capture(m);
        const d = s.diffuseScale;
        m.diffuseColor.copyFromFloats(o.diffuse.r * d, o.diffuse.g * d, o.diffuse.b * d);
        const a = s.diffuseScale * s.ambientScale;
        m.ambientColor.copyFromFloats(o.ambient.r * a, o.ambient.g * a, o.ambient.b * a);
        // PMX specular is additive; a white specular with a low power (Mint swimsuit: (1,1,1), power 1)
        // spreads a highlight over the whole body and washes the texture out to white.
        const sp = s.specularScale;
        m.specularColor.copyFromFloats(o.specular.r * sp, o.specular.g * sp, o.specular.b * sp);

        if (s.sphereAddStrength !== 1 || sphereColorEnabled.has(m)) {
            // The setter enables SPHERE_TEXTURE_COLOR (a shader recompile); only do it when needed.
            m.sphereTextureMultiplicativeColor = new Color4(s.sphereAddStrength, s.sphereAddStrength, s.sphereAddStrength, 1);
            sphereColorEnabled.add(m);
        }

        const wantToon = s.toon ? o.toonTexture : null;
        if (m.toonTexture !== wantToon) m.toonTexture = wantToon;

        m.renderOutline = s.outline && o.renderOutline;
        m.outlineWidth = o.outlineWidth * s.outlineScale;

        applyAlphaMode(m, s.alphaMode);
    }
}
