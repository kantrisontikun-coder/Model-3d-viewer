# ADR 0004 — VRM avatars through Babylon's own glTF loader

- Status: Accepted (2026-12-19, Phase 6 step 2; owner picked “VRM support” from the income plan, D27)
- Context: VTubers and OC owners usually have their avatar as a `.vrm` (binary glTF 2.0 with VRM
  extensions), not as `.pmx`. Supporting it lets the reference-sheet tool serve them (Phase 6 plan).

## Decision

1. **`@babylonjs/loaders` 8.45.3** (Apache-2.0), pinned to the same version as `@babylonjs/core`
   (ADR 0001). Only the glTF 2.0 loader and the `KHR_materials_unlit`, `KHR_materials_emissive_strength`
   and `KHR_texture_transform` extensions are imported, from `src/loaders/vrm.ts`, which the app loads
   with `import()` on the first `.vrm` (≈ 229 KB chunk since the toon look, which now also holds
   `PBRMaterial`; before that the glTF loader fetched it as its own ≈ 93 KB chunk; start-up bundle unchanged).
2. **No VRM library.** The maintained loaders target Babylon 5/6 (`babylon-vrm-loader` 2.0.0 peers
   `@babylonjs/core ^5.19`, `babylonjs-vrm-loader` 0.0.9 pins 6.8.0). We read the few VRM fields we
   need ourselves (`VRM` 0.x / `VRMC_vrm` 1.0: version, name, humanoid bone → node index).
3. **Look:** the glTF fallback materials are used. VRM exporters write MToon materials with a
   `KHR_materials_unlit` fallback, so avatars first render flat. Since 2026-12-20 (owner asked for
   “toon shading for VRM”) `src/loaders/vrmToon.ts` adds a light MToon look on top: it reads
   `VRMC_materials_mtoon` (1.0) or `VRM/MToon` `materialProperties` (0.x, converted like pixiv/three-vrm's
   v0-compat plugin: sRGB colours → linear, `_ShadeShift`/`_ShadeToony` → shift/toony, outline cm → m),
   then a `MaterialPluginBase` plugin on each PBR material blends the albedo towards the shade colour
   with MToon's ramp `linearstep(-1 + toony, 1 - toony, N·L + shift)`, and Babylon's mesh outline
   (`renderOutline`) draws world-width outlines (screen-width ones approximated ×1.3 m, capped at 1 cm).
   The toon light follows the drawing camera (from the viewer, a little above and right), so every
   view of a reference sheet is lit alike. The light panel does not apply to VRM models.
4. **Placement:** scaled ×12.5 (metres → MMD units), VRM 1.0 turned 180° so every model faces the
   default camera like MMD models. Wrapped in an empty mesh so the rest of the app keeps one root.
5. **Posing:** the same pose handles, through a joint adapter (`features/pose/poseBones.ts`). glTF
   parent frames contain Babylon's handedness mirror (scale z = −1), so the gizmo's world-space change
   D is applied as `L₀ × (P × D × P⁻¹)` instead of decomposing mirrored matrices. Checked with a
   NullEngine test (max matrix error 1.4e-6 through a mirrored root).

## Not supported (yet)

The rest of MToon (shade/rim/matcap textures, emissive tweaks, outline width textures, lit
outline colour), spring bones (hair/skirt physics), expressions/blend shapes, node
constraints, VRM animation. `.glb` files without VRM data are rejected with a readable message.

## Consequences

- +1 runtime dependency (no new transitive packages; `babylonjs-gltf2interface` is types only).
- `LoadedModel` gained `meshes` and `humanoid`; head/centre lookups go through `scene/modelPoints.ts`.
