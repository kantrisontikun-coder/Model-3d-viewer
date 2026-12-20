// Light version of VRM's MToon look (ADR 0004): two-tone "anime" shading and an outline.
// Part of the lazily loaded VRM chunk, like the glTF loader.
import "@babylonjs/core/Rendering/outlineRenderer";

import type { AssetContainer } from "@babylonjs/core/assetContainer";
import { MaterialPluginBase } from "@babylonjs/core/Materials/materialPluginBase";
import type { MaterialDefines } from "@babylonjs/core/Materials/materialDefines";
import { PBRMaterial } from "@babylonjs/core/Materials/PBR/pbrMaterial";
import { ShaderLanguage } from "@babylonjs/core/Materials/shaderLanguage";
import type { UniformBuffer } from "@babylonjs/core/Materials/uniformBuffer";
import type { Scene } from "@babylonjs/core/scene";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { Axis } from "@babylonjs/core/Maths/math.axis";
import { Mesh } from "@babylonjs/core/Meshes/mesh";

/**
 * MToon settings of one glTF material, already in VRM 1.0 terms (VRM 0.x values are converted
 * the way pixiv/three-vrm's v0-compat plugin does). Colours are linear RGB.
 */
export interface VrmToon {
    /** Shade colour ÷ base colour, per channel: what the albedo is multiplied by in shadow. */
    shadeRatio: [number, number, number];
    shadingShift: number;
    shadingToony: number;
    /** Outline width in metres (model space), 0 = no outline. */
    outlineWidth: number;
    outlineColor: [number, number, number];
}

/** Screen-space outline widths are a share of the view height; this turns one into metres at a full-body view. */
const SCREEN_OUTLINE_TO_METRES = 1.3;
/** Wider outlines than this (1 cm) are almost always a unit mix-up and would swallow the model. */
const MAX_OUTLINE_METRES = 0.01;

type Rgb = [number, number, number];

function rgb(v: unknown, fallback: Rgb): Rgb {
    if (!Array.isArray(v) || v.length < 3) return fallback;
    const [r, g, b] = v as unknown[];
    return typeof r === "number" && typeof g === "number" && typeof b === "number" ? [r, g, b] : fallback;
}

/** sRGB → linear (VRM 0.x stores MToon colours in sRGB). */
function gammaEotf(c: number): number {
    return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

function shadeRatio(shade: Rgb, base: Rgb): Rgb {
    return shade.map((s, i) => {
        const b = base[i] ?? 1;
        return b > 1e-4 ? Math.min(s / b, 4) : s;
    }) as Rgb;
}

function outlineMetres(mode: string, width: number): number {
    if (!(width > 0)) return 0;
    if (mode === "worldCoordinates") return Math.min(width, MAX_OUTLINE_METRES);
    if (mode === "screenCoordinates") return Math.min(width * SCREEN_OUTLINE_TO_METRES, MAX_OUTLINE_METRES);
    return 0;
}

interface MtoonV1 {
    shadeColorFactor?: unknown;
    shadingShiftFactor?: number;
    shadingToonyFactor?: number;
    outlineWidthMode?: string;
    outlineWidthFactor?: number;
    outlineColorFactor?: unknown;
}

interface MaterialPropertiesV0 {
    name?: string;
    shader?: string;
    floatProperties?: Record<string, number>;
    vectorProperties?: Record<string, number[]>;
}

export interface GltfMaterialJson {
    name?: string;
    pbrMetallicRoughness?: { baseColorFactor?: number[] };
    extensions?: { VRMC_materials_mtoon?: MtoonV1 };
}

/** VRM 1.0: `VRMC_materials_mtoon` on each glTF material. */
export function toonFromV1(material: GltfMaterialJson): VrmToon | null {
    const m = material.extensions?.VRMC_materials_mtoon;
    if (!m) return null;
    const base = rgb(material.pbrMetallicRoughness?.baseColorFactor, [1, 1, 1]);
    return {
        shadeRatio: shadeRatio(rgb(m.shadeColorFactor, [0, 0, 0]), base),
        shadingShift: m.shadingShiftFactor ?? 0,
        shadingToony: m.shadingToonyFactor ?? 0.9,
        outlineWidth: outlineMetres(m.outlineWidthMode ?? "none", m.outlineWidthFactor ?? 0),
        outlineColor: rgb(m.outlineColorFactor, [0, 0, 0])
    };
}

/** VRM 0.x: `extensions.VRM.materialProperties`, matched to glTF materials by name. */
export function toonFromV0(props: MaterialPropertiesV0): VrmToon | null {
    if (props.shader !== "VRM/MToon") return null;
    const f = props.floatProperties ?? {};
    const v = props.vectorProperties ?? {};
    const base = rgb(v._Color, [1, 1, 1]).map(gammaEotf) as Rgb;
    const shade = rgb(v._ShadeColor, [0.97, 0.81, 0.86]).map(gammaEotf) as Rgb;
    let shift = f._ShadeShift ?? 0;
    let toony = f._ShadeToony ?? 0.9;
    toony = toony + (1 - toony) * (0.5 + 0.5 * shift);
    shift = -shift - (1 - toony);
    const mode = ["none", "worldCoordinates", "screenCoordinates"][f._OutlineWidthMode ?? 0] ?? "none";
    return {
        shadeRatio: shadeRatio(shade, base),
        shadingShift: shift,
        shadingToony: toony,
        outlineWidth: outlineMetres(mode, 0.01 * (f._OutlineWidth ?? 0)),
        outlineColor: rgb(v._OutlineColor, [0, 0, 0]).map(gammaEotf) as Rgb
    };
}

/** Reads the MToon settings of every material of a VRM's glTF JSON, by material index. */
export function readToonMaterials(materials: GltfMaterialJson[], v0Props: MaterialPropertiesV0[] | null): (VrmToon | null)[] {
    if (!v0Props) return materials.map(toonFromV1);
    const byName = new Map<string, MaterialPropertiesV0>();
    for (const p of v0Props) if (p.name) byName.set(p.name, p);
    return materials.map(m => {
        const p = m.name ? byName.get(m.name) : undefined;
        return p ? toonFromV0(p) : null;
    });
}

/**
 * Where the toon light comes from, relative to the camera that is drawing: mostly from the
 * viewer, a little above and to the right. Lighting that follows the camera keeps every view of
 * a reference sheet (front, side, back) lit the same way, instead of the back being all shadow.
 */
const LIGHT_UP = 0.6;
const LIGHT_RIGHT = 0.3;

/**
 * Shader plugin for the glTF (PBR, unlit) materials: in the part of the model turned away from
 * the light, the albedo moves towards the MToon shade colour. Same ramp as MToon:
 * linearstep(-1 + toony, 1 - toony, N·L + shift).
 */
class MToonLitePlugin extends MaterialPluginBase {
    private readonly _shade: Color3;
    private readonly _lightDir = new Vector3(0, 1, 0);
    private readonly _right = new Vector3();

    public constructor(material: PBRMaterial, private readonly _toon: VrmToon) {
        super(material, "MToonLite", 200, { MTOON_LITE: false }, true, true);
        this._shade = new Color3(..._toon.shadeRatio);
    }

    public override getClassName(): string {
        return "MToonLitePlugin";
    }

    public override isCompatible(shaderLanguage: ShaderLanguage): boolean {
        return shaderLanguage === ShaderLanguage.GLSL;
    }

    public override prepareDefines(defines: MaterialDefines): void {
        (defines as unknown as Record<string, boolean>).MTOON_LITE = true;
    }

    public override getUniforms(): { ubo: { name: string; size: number; type: string }[]; fragment: string } {
        return {
            ubo: [
                { name: "mtoonShade", size: 3, type: "vec3" },
                { name: "mtoonLightDir", size: 3, type: "vec3" },
                { name: "mtoonParams", size: 2, type: "vec2" }
            ],
            fragment: "#ifdef MTOON_LITE\nuniform vec3 mtoonShade;\nuniform vec3 mtoonLightDir;\nuniform vec2 mtoonParams;\n#endif\n"
        };
    }

    public override bindForSubMesh(uniformBuffer: UniformBuffer, scene: Scene): void {
        // Direction towards the light, in world space (normals are world space too). The scene's
        // active camera is also the one a screenshot render target uses while it draws.
        const camera = scene.activeCamera;
        if (camera) {
            camera.getDirectionToRef(Axis.Z, this._lightDir);
            camera.getDirectionToRef(Axis.X, this._right);
            this._lightDir.scaleInPlace(-1).addInPlaceFromFloats(0, LIGHT_UP, 0);
            this._lightDir.addInPlace(this._right.scaleInPlace(LIGHT_RIGHT)).normalize();
        }
        uniformBuffer.updateColor3("mtoonShade", this._shade);
        uniformBuffer.updateVector3("mtoonLightDir", this._lightDir);
        uniformBuffer.updateFloat2("mtoonParams", this._toon.shadingShift, this._toon.shadingToony);
    }

    public override getCustomCode(shaderType: string): Record<string, string> | null {
        if (shaderType !== "fragment") return null;
        return {
            // finalDiffuse is the albedo here (unlit) and is still linear; image processing comes later.
            CUSTOM_FRAGMENT_BEFORE_FINALCOLORCOMPOSITION: `
#ifdef MTOON_LITE
{
    float mtoonLow = -1.0 + mtoonParams.y;
    float mtoonHigh = 1.0 - mtoonParams.y;
    float mtoonShading = dot(normalW, mtoonLightDir) + mtoonParams.x;
    mtoonShading = clamp((mtoonShading - mtoonLow) / max(mtoonHigh - mtoonLow, 1e-5), 0.0, 1.0);
    finalDiffuse *= mix(mtoonShade, vec3(1.0), mtoonShading);
}
#endif
`
        };
    }
}

/** glTF material index of a material the loader created (it records "/materials/<index>"). */
function materialIndex(material: unknown): number | null {
    const pointers = (material as { _internalMetadata?: { gltf?: { pointers?: string[] } } })._internalMetadata?.gltf?.pointers;
    for (const p of pointers ?? []) {
        const m = /^\/materials\/(\d+)$/.exec(p);
        if (m?.[1]) return Number(m[1]);
    }
    return null;
}

/**
 * Gives a loaded VRM its toon look: shade ramp on every MToon material and Babylon's mesh outline
 * where the material asks for one. Returns how many materials got the toon shading.
 */
export function applyVrmToon(container: AssetContainer, toons: readonly (VrmToon | null)[]): number {
    let count = 0;
    const byMaterial = new Map<PBRMaterial, VrmToon>();
    for (const material of container.materials) {
        if (!(material instanceof PBRMaterial)) continue;
        const i = materialIndex(material);
        const toon = i === null ? null : toons[i];
        if (!toon) continue;
        // MToon's lit side is the base colour, which is what the unlit fallback draws already.
        material.unlit = true;
        new MToonLitePlugin(material, toon);
        byMaterial.set(material, toon);
        count++;
    }
    for (const mesh of container.meshes) {
        if (!(mesh instanceof Mesh) || !(mesh.material instanceof PBRMaterial)) continue;
        const toon = byMaterial.get(mesh.material);
        if (!toon || toon.outlineWidth <= 0) continue;
        mesh.outlineWidth = toon.outlineWidth;
        mesh.outlineColor = new Color3(...toon.outlineColor).toGammaSpace();
        mesh.renderOutline = true;
    }
    return count;
}
