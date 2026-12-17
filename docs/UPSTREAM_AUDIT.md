# Upstream Audit — `Phoshco/model-viewer`

> Status: **Complete (Phase 1)** · Audit date: 2026-12-17 · Auditor: AI agent (Phase 1)
>
> Audited revision: `Phoshco/model-viewer@60a63ec47fdff0c9274ed45e7550942619868ed0`
> (`main`, 2026-11-20, "fix pose feature"). Clone location during audit: `.tmp-upstream/`
> (git-ignored, read-only). All line numbers below refer to that revision.
>
> Asset repos inspected (blob-less clones, JSON + the two affected models only):
> `Phoshco/ww@baa8d6cb` (Wuthering Waves), `Phoshco/nte@31c946d6` (Neverness to Everness).
> Live host probed: `https://phoshco.github.io/` on 2026-12-17.

> **Decision update (2026-12-17, after owner interview):** this audit is a historical record.
> Where its “fix direction” sections differ from `SPEC.md` v2.0, **SPEC wins**. Changes:
> classic upstream lighting stays the default and Mint is fixed per-model; data is read live from
> `phoshco.github.io` with fixes in `public/overrides.json`, which replaces the `models.json` idea;
> motions and physics were removed from v1. See `SPEC.md §11`.

## สรุปสั้น (Thai summary)

| เรื่อง | ข้อสรุป | ความมั่นใจ |
|---|---|---|
| **แหล่ง Asset** | รายชื่อตัวละคร + โมเดล `.pmx` + texture + รูป portrait โหลดข้ามโดเมนจาก `https://phoshco.github.io/{gi,hsr,zzz,ww,hna,nte}/…` (GitHub Pages ของ repo แยกเกมละ repo). ท่าเต้น `.bvmd`, เพลง `.mp3/.wav`, วิดีโอ `.mp4` และ stage sphere `.pmx` ถูก **commit ไว้ใน repo ต้นฉบับเอง** (`docs/res/…`). CORS เปิด `*`, cache 10 นาที, **path case-sensitive** | ยืนยันจาก live probe |
| **Bug #1 Mint แสงล้น** | Texture โหลดครบ 9/9 (ไม่ใช่ 404). สาเหตุคือ **ไฟรวมเกิน 1.0** (Hemispheric 0.4 + Directional 0.8 = 1.2) และ `groundColor` ขาว (1,1,1) ทำให้ไฟ hemispheric สว่างเท่ากันทุกทิศ → ใน shader ของ babylon-mmd ค่า `diffuseBase × diffuseColor` ถูก `clamp(…,0,1)` **ก่อน** คูณ texture → วัสดุที่ใช้ toon ramp (ผิว/หน้า = toon05, ชุด/ผม = toon01) มีค่าแสง 1.04–1.20 ทุกจุด → ถูกตัดเป็น 1.0 ทั้งผืน = **ไม่มีเงาเลย เห็นแค่สี albedo แบนๆ**. Texture ผิวและชุดของ Mint สว่าง (p95 ≈ 0.87–0.92) จึงดูขาวจ้ากลืนมิติ ส่วนผม (p95 ≈ 0.7) และตา (ไม่มี toon) ยังมีสี. Tone mapping ปิดอยู่ แต่ **เปิดอย่างเดียวแก้ไม่ได้** เพราะ clamp เกิดใน material shader แล้ว | สูง (วิเคราะห์ shader + วัดค่า texture/toon จริง) — รอยืนยันด้วยภาพใน Phase 2 |
| **Bug #2 Lucielle ขาวล้วน** | **Texture 404 ทั้งหมด 25/25.** วันที่ 2026-12-12 00:52 (+08) มีการอัปเดต `Lucielle.pmx` ใหม่ (3 MB → 13 MB) ที่อ้าง path `tex/…` แต่โฟลเดอร์จริงชื่อ `TEX/`. 11 นาทีต่อมามี commit "fix" rename `TEX → TEXa → tex` แต่ **GitHub Pages ยังเสิร์ฟ snapshot เก่า** (live: `TEX/…` = 200, `tex/…` = 404). พอ diffuse texture โหลดไม่ได้ babylon-mmd แค่ log error แล้วปล่อยวัสดุไม่มี texture → สีขาว (diffuse 1.0) เหลือแต่ outline (outline ไม่ต้องใช้ texture). **ไม่ใช่** shader exception และ **ไม่ใช่** เวอร์ชัน babylon-mmd (lockfile ยังเป็น 1.1.0 เหมือนเดิม). มีปัญหาแฝงอีกตัว: `Tex\cheek_00.tga` สะกดตัวใหญ่ จะยัง 404 แม้ deploy ใหม่แล้ว | ยืนยันจาก live probe |
| **Architecture** | ต้นฉบับเป็นไฟล์เดียว 2,151 บรรทัด, build ไม่ได้จาก clone เปล่า (`src/fb.ts` กับ `res/` ถูก gitignore), Babylon หลายเวอร์ชันปนกัน, ไม่มีระบบแจ้ง texture error. แนะนำ **Vite + TypeScript (strict) + Tailwind v4 + Babylon.js 9 + babylon-mmd 1.3 (pin exact)** แยกโมดูล `scene / loaders / rendering / physics / ui` | — |

---

## 1. Asset Source

### 1.1 Where every asset class comes from

| Asset | Code location | Resolved URL pattern | Hosted in |
|---|---|---|---|
| Character lists (6 games × base + skins) | `src/scene/sceneBuilder.ts:105-116` (`fetch(\`${baseUrl}gi/genshin.json\`)` …) | `https://phoshco.github.io/{gi,hsr,zzz,ww,hna,nte}/{genshin,hsr,zzz,wuwa,hna,nte,skins}.json` | Separate GitHub repos `Phoshco/gi`, `Phoshco/hsr`, `Phoshco/zzz`, `Phoshco/ww`, `Phoshco/hna`, `Phoshco/nte` served as GitHub Pages *project sites* under `phoshco.github.io/<repo>/` |
| `baseUrl` constant | `src/config.ts:1` | `"https://phoshco.github.io/"` (hard-coded; a localhost alternative is commented out on line 2) | — |
| Character model (`.pmx`) | `sceneBuilder.ts:421-434` (initial), `:1376-1391` (`createCharacter`), `:1611-1621` (second character) | `baseUrl + char.directory + "/" + char.pmx` → e.g. `https://phoshco.github.io/ww/chars/Lucielle/Lucielle.pmx` | Same per-game repos. **Characters are plain `.pmx`, not `.bpmx`** — `bpmxLoader` is imported (`:12`) but unused for characters |
| Textures | Implicit — babylon-mmd resolves each PMX texture path relative to the model's directory | `…/chars/<Name>/<pmx texture path with \ → />` | Same per-game repos |
| Portraits | `src/ui/components/CharacterGrid.tsx:45` (`${baseUrl}${char.image}`) | e.g. `https://phoshco.github.io/ww/WuWa/Lucielle.png` | Same per-game repos |
| Extra characters (Paimon, Pom-Pom, Bangboo, Abby) | `sceneBuilder.ts:65` imports `../../res/assets/extras.json` at build time | Entries point back into the per-game repos | `res/` is **git-ignored** upstream (`.gitignore:130`) |
| Stage ("character sphere") `.pmx` + textures | `sceneBuilder.ts:444-461`, `:1421-1435` via `resUrl("res/stages/GenshinCharacterSphere/CharacterSphere_<Element>V.pmx")` | `https://phoshco.github.io/model-viewer/res/stages/…` | Committed in the upstream app repo under `docs/res/stages/` (build output) |
| Motions (`.bvmd`), camera (`.bvmd`), music (`.mp3`/`.wav`), PV video (`.mp4`) | `sceneBuilder.ts:66` imports `res/cam_motion/motion.json`; `:296-311` picks a **random** track; `:377-390` loads camera + model motion | `res/cam_motion/<track>/…` relative to the app (e.g. `Specialist (Never End ver.)/music001.mp3`) | Committed in upstream `docs/res/cam_motion/` (≈ 9 tracks, incl. third-party music and motion data) |
| UI icons, backgrounds (`hoyo.png`, `hoyo_dark.png`), particle flare | `src/ui/components/Toolbar.tsx`, `sceneBuilder.ts:270, 899-901` | `resUrl("res/assets/…")` | Upstream `docs/res/assets/` |
| Analytics | `sceneBuilder.ts:69, 102, 167-175, 873-881` (`FirebaseInstance.countUp`) | Firebase | `src/fb.ts` is **git-ignored** upstream (`.gitignore:131`) |

### 1.2 Host behaviour observed on the live site (2026-12-17)

```
curl -sI https://phoshco.github.io/ww/chars/Lucielle/Lucielle.pmx
  access-control-allow-origin: *        ← cross-origin fetch/XHR allowed
  cache-control: max-age=600            ← 10-minute CDN/browser cache
  last-modified: Fri, 11 Dec 2026 17:00:53 GMT
  content-length: 13139364
```

Constraints that follow:

1. **CORS is open (`*`)** for GitHub Pages, so a viewer on any origin can fetch JSON, PMX and textures. No credentials are sent, so nothing needs `crossOrigin="use-credentials"`.
2. **Paths are case-sensitive.** GitHub Pages serves from a Linux filesystem. Most PMX files are authored on Windows (case-insensitive, `\` separators), so a texture path `Tex\cheek_00.tga` against a folder named `tex/` resolves locally but **404s on the web**. babylon-mmd normalises `\` to `/` (`babylon-mmd/esm/Loader/Util/pathNormalize.js`) but does **not** fix case.
   - Note: babylon-mmd's *local-file* resolver upper-cases its file map (`esm/Loader/referenceFileResolver.js:35,41`), so the same model can look **fine when loaded from a local folder and white when loaded from a URL**. Any “works on my machine” report must be checked against the hosted URL.
3. **Deploy lag / failed deploys are invisible to the viewer.** The live site can lag behind (or never receive) the latest commit of the asset repo — see Bug #2.
4. **Size limits.** GitHub blocks individual files > 100 MB and recommends Pages sites ≤ 1 GB. The asset repos already hold very large unreferenced files (e.g. Mint has three 48–64 MB `.TGA`/`.tga` duplicates of PNGs it actually uses). Upstream textures are commonly 2048²–4096² PNGs (a 4096² RGBA texture is 64 MB of GPU memory before mipmaps), which is a mobile memory risk.
5. **COOP/COEP removed.** `webpack.config.ts:138-150` documents that `Cross-Origin-Embedder-Policy: require-corp` was dropped because it blocked cross-origin portraits; consequently `SharedArrayBuffer` (multi-threaded physics WASM) is unavailable and the app uses the single-threaded `MmdWasmInstanceTypeSPR` (`sceneBuilder.ts:61, 336`). GitHub Pages cannot set COOP/COEP headers anyway.
6. **Hot-linking is a policy question, not a technical one.** The assets are fan-made MMD conversions of commercial game characters; their redistribution terms are set by the original model authors/IP holders and are not covered by upstream's MIT licence. This project therefore never copies them and treats any remote asset host as *configuration* (see `SPEC.md §3` and `AGENTS.md §3`).

### 1.3 Character JSON shape (upstream)

`src/sceneBuilder.types.ts:2-13`:

```ts
interface BaseCharData {
  id: number;          // first digit encodes the game: 1=GI 2=HSR 3=ZZZ 4=WuWa 5=HNA 6=NTE (sceneBuilder.ts:160-166)
  name: string; weaponType: string; element: string; gender: string; rarity: number;
  directory: string;   // e.g. "ww/chars/Lucielle"
  image: string;       // portrait path relative to baseUrl
  pmx: string;         // file name inside directory
  exception?: boolean; // load with buildSkeleton:false, buildMorph:false (sceneBuilder.ts:183-185, 425)
}
```

Observations: the game is encoded in the numeric id; skins share the base character's `id` (e.g. Mint swimsuit reuses `60000003`); `exception` is a per-model loader workaround (currently set for David, Adam Smasher, Muyu, Mornye skin, two “Aeon ★ Aha” skins). Our schema replaces these implicit conventions with explicit fields (`SPEC.md §3`).

---

## 2. Bug #1 — Overexposure / flat, washed-out shading (example: **Mint**, NTE)

### 2.1 Symptom

Hair and eyes keep their colour, but skin and outfit render bright, flat and “glowing”, with no visible shading or depth.

### 2.2 Ruled out: missing textures

All 9 texture URLs referenced by `Mint.pmx` return **200** on the live host:

```
200 tex/T_player_019_mint_face_d.png      200 spa/SSShine2.png
200 tex/T_player_019_mint_eyes_d.png      200 tex/T_player_019_mint_hair_01_d.png
200 tex/T_player_019_mint_01_d.png        200 spa/hair-a.bmp
200 tex/T_player_019_mint_02_d.png        200 tex/T_player_019_mint_hair_02_d.png
200 tex/common_face_d.png                 TOTAL ok=9 fail=0
```

All diffuse textures are fully opaque (alpha min = 1.0), so the forced-alpha workaround in `sceneBuilder.materials.ts` is not what washes Mint out (it is still a problem — see §2.6).

### 2.3 Root cause: total light > 1.0 gets clamped *inside* the material shader

**Upstream light rig** (`src/scene/sceneBuilder.ts:246-252`):

```ts
hemisphericLight.intensity   = 0.4;
hemisphericLight.groundColor = new Color3(1, 1, 1);  // ground = sky = white → same light from every direction
directionalLight.intensity   = 0.8;                  // total = 1.2
```

**How babylon-mmd 1.1.0 shades an `MmdStandardMaterial`** (`babylon-mmd/esm/Loader/Shaders/mmdStandard.js`):

```glsl
// line 35 — PMX diffuse + PMX ambient, clamped
vec3 diffuseColor = clamp(vDiffuseColor.rgb + vAmbientColor, 0.0, 1.0);   // Mint: 1.0 + 0.5 → 1.0
// lines 40-41 — with a toon texture, the directional light contributes diffuse * toonRamp(N·L)
diffuseBase += mix(info.diffuse * shadow, toonNdl * info.diffuse, info.isToon);
// lines 42-55 — the sum is clamped BEFORE the texture multiply
vec3 finalDiffuse = clamp(diffuseBase * diffuseColor + emissiveColor, 0.0, 1.0) * baseColor.rgb;
```

So the light factor applied to the texture is `min(1, hemi + dir × toon(N·L))`. With a white ground colour the hemispheric term is a constant 0.4, so all shading must come from the toon ramp. Measured values of babylon-mmd's built-in shared toon ramps (PMX shared toon index *n* maps to `SharedToonTextures.Data[n+1]`, `mmdAsyncTextureLoader.js:291-309`):

| PMX shared toon | Ramp min…max | Upstream light factor `0.4 + 0.8 × ramp` | After clamp | Proposed `0.3 + 0.7 × ramp` |
|---|---|---|---|---|
| toon01 (index 0) | 0.80…1.00 | 1.04…1.20 | **1.00 everywhere (flat)** | 0.86…1.00 |
| toon04 (index 3) | 0.60…1.00 | 0.88…1.20 | 0.88…1.00 | 0.72…1.00 |
| toon05 (index 4) | 0.94…1.00 | 1.16…1.20 | **1.00 everywhere (flat)** | 0.96…1.00 |

**Mint's materials** (parsed from `nte/chars/Mint/Mint/Mint.pmx`): every material has diffuse = 1.0, ambient = 0.5. Skin `肌` and face `面` use **toon05**; outfit `服1/服2` and hair `前发/后发` use **toon01** (+ additive sphere maps); eyes/brows/lashes have **no toon** (→ plain `N·L` shading, so they still look shaded).

Result: on every toon material the light factor is ≥ 1.04 even on the side facing away from the light, so after the clamp the surface shows its raw albedo with **zero shading** — shadows included, because the shadow term also passes through the same ramp. Mint's skin/outfit textures are very light (luminance p95 = 0.87–0.92 for `mint_01_d`/`mint_02_d`/`face_d`) so they read as glaring white; her hair textures are darker and saturated (p95 ≈ 0.69–0.74) so they keep visible colour. This exactly matches the reported symptom.

### 2.4 Contributing factors

| # | Factor | Location | Effect |
|---|---|---|---|
| a | Tone mapping disabled | `sceneBuilder.ts:889` (`toneMappingEnabled = false`; ACES type set but unused) | Additive sphere maps (`SPHERE_TEXTURE_BLEND_MODE_ADD`, outfit + hair) push values > 1 that then hard-clip. Turning tone mapping on **alone does not fix Bug #1** because the main clamp happens in the material shader before post-processing. |
| b | HDR pipeline + chromatic aberration (amount 1) + vignette | `sceneBuilder.ts:884-895` | Extra cost on mobile; aberration adds colour fringing that reads as “glow”. |
| c | `groundColor = (1,1,1)` | `sceneBuilder.ts:249` | Removes the only non-toon source of directional variation. |
| d | No per-model or per-material override | — | One global rig for six games whose models were authored for different toon/ambient conventions. |

### 2.5 Fix direction (specified in `SPEC.md §2`)

1. Default rig with **total intensity ≤ 1.0** (proposed: hemispheric 0.3, directional 0.7) and a non-white `groundColor` option for more depth.
2. **Material Normalizer** (per model, configurable): diffuse scale (scales PMX diffuse + ambient together, since `clamp(1.0 + 0.5)` stays 1.0 otherwise), ambient scale (`applyAmbientColorToDiffuse` / ambient multiplier), sphere-add strength (`sphereTextureMultiplicativeColor`), toon on/off.
3. Image processing with explicit **exposure / contrast** and selectable tone mapping (`TONEMAPPING_KHR_PBR_NEUTRAL` default candidate, ACES, none) — mainly to tame additive spheres and bright backgrounds.
4. Live **Lighting & Shader panel** + per-model overrides in `models.json` so a new character never needs a code change.
5. Phase 2 must confirm the analysis visually (A/B screenshots, upstream rig vs. new rig) before closing the bug.

### 2.6 Related upstream material problems (not the Mint root cause, still to avoid)

`src/sceneBuilder.materials.ts:6-18` runs on **every** character material:

```ts
material.forceDepthWrite = true;
material.useAlphaFromDiffuseTexture = true;
diffuseTexture.hasAlpha = true;                     // even for opaque RGB textures
if (transparencyMode === MATERIAL_ALPHABLEND) { transparencyMode = MATERIAL_ALPHATESTANDBLEND; alphaCutOff = 0.01; }
```

This overrides babylon-mmd's own per-material alpha evaluation (`MmdMaterialRenderMethod.DepthWriteAlphaBlendingWithEvaluation`, `materialBuilderBase.js:14-49`), so opaque materials are drawn through the blended path (sorting artefacts, overdraw cost on mobile). For textures whose alpha channel is a mask rather than opacity (common in game rips), it would also make surfaces semi-transparent against the white/grey background — a *second* way to get a washed-out look. New code must keep babylon-mmd's evaluation and only override per material/per model through config.

---

## 3. Bug #2 — Whole model white, only outlines visible (example: **Lucielle**, WuWa)

### 3.1 Symptom

Lucielle used to render correctly; recently the whole body is white with only black outlines.

### 3.2 Root cause: every texture 404s (case-sensitive path + stale GitHub Pages deploy)

Live probe of all 25 texture paths in the currently served `Lucielle.pmx` (13,139,364 bytes, `last-modified 2026-12-11T17:00:53Z`):

```
404 tex/T_R2T1LuxierMd10011Eye_D_noalpha.png      … (23 more) …      404 Tex/cheek_00.tga
TOTAL ok=0 fail=25

200 https://phoshco.github.io/ww/chars/Lucielle/TEX/T_R2T1LuxierMd10011Face_D_noalpha.png   ← folder is upper-case on the live site
404 https://phoshco.github.io/ww/chars/Lucielle/tex/T_R2T1LuxierMd10011Face_D_noalpha.png   ← path the PMX asks for
```

History of `Phoshco/ww` → `chars/Lucielle` (all times +08:00):

| Commit | Time | Change |
|---|---|---|
| `811618a` | 2026-11-30 01:11 | Lucielle added (4.5 MB PMX, `textures/` folder) — rendered fine |
| `e225583` | 2026-12-03 17:23 | Update (3.0 MB PMX) — rendered fine |
| `332a771` | **2026-12-12 00:52** | “Anna Lucielle update”: **new 13 MB PMX (different author, `鳴潮_luxier`) referencing `tex/…`**, textures added under **`TEX/`** |
| `b23223a` | 2026-12-12 01:03:43 | “fix”: rename `TEX/` → `TEXa/` |
| `baa8d6c` | 2026-12-12 01:03:56 | “fix”: rename `TEXa/` → `tex/` (the standard Windows workaround for a case-only rename) |

The repository HEAD is therefore *almost* consistent (`tex/` folder, `tex/` paths), but **the live GitHub Pages site still serves the `332a771` snapshot** (`TEX/` exists, `tex/` and `TEXa/` do not). The rename-only “fix” commits were never deployed (most likely a failed/skipped Pages build for that large repo; the build log is not publicly accessible, so the *why* is unconfirmed, the *what* is confirmed).

Even after a successful redeploy, one texture will still fail: material `Cheek` references **`Tex\cheek_00.tga`** (capital `T`) while the folder is `tex/`.

### 3.3 Why a 404 produces “white + outline” instead of an error

- `MmdStandardMaterialBuilder` inherits `loadDiffuseTexture` from `StandardMaterialBuilder`, which on a failed load calls `logger.error("Failed to load diffuse texture: …")` and leaves `material.diffuseTexture = null` (`babylon-mmd@1.1.0/esm/Loader/standardMaterialBuilder.js:72`; sphere/toon equivalents in `mmdStandardMaterialBuilder.js:76, 120`). Loading continues and the model promise resolves normally.
- With no texture, `finalDiffuse = clamp(lightFactor × diffuseColor) × 1.0` — and since every Lucielle material has diffuse 1.0 + ambient 0.5 (clamped to 1.0) and the light factor is clamped to 1.0 (Bug #1), every surface is pure white.
- The outline is drawn by `MmdOutlineRenderer` from PMX edge colour/size only; it never needs a texture, so it survives.
- Upstream only logs to the console (`loggingEnabled: true`, `sceneBuilder.ts:423`). There is no UI signal, so on mobile the failure is invisible.

### 3.4 Hypotheses explicitly ruled out

| Hypothesis | Verdict | Evidence |
|---|---|---|
| Shader compile error / runtime exception | ✗ | Same code path renders other WuWa models; a shader failure would make the mesh invisible or magenta-less black, not textured-white with a working outline. |
| `babylon-mmd` version change | ✗ | `package-lock.json` still pins `babylon-mmd@1.1.0` + `@babylonjs/core@8.45.3`; the upstream app did not change around 2026-12-12 (last app commit 2026-11-20). The deployed bundle contains core `8.45.3`. |
| Texture too large for GPU | ✗ | New textures are 2048² (PNG RGB/RGBA/LA), well within limits. |
| Model needs `exception` (no skeleton/morph) | ✗ | PMX parses cleanly (PMX 2.0, 3 additional UVs, 25 materials); `exception` affects bones/morphs, not textures. |
| Material freeze (`scene.freezeMaterials()` + `blockMaterialDirtyMechanism`) | ✗ for this bug | babylon-mmd awaits all texture loads before resolving the container (`mmdModelLoader.js:150`), so materials compile with their textures. It *is* a latent hazard: `createCharacter()` never re-enables the dirty mechanism (`sceneBuilder.ts:1368-1395`, compare `addSecondCharacter` at `:1598-1602`, which does). Any texture assigned after first render would silently never appear. New code must not reuse this pattern. |

### 3.5 Fix direction (specified in `SPEC.md §2.4` and `AGENTS.md §5`)

1. **Texture diagnostics**: record every failed diffuse/sphere/toon texture per model and surface it in the UI (badge + list of missing paths) instead of console-only.
2. **Visible fallback** in debug mode (checker/magenta) so “missing texture” never looks like “bright lighting”.
3. **Case-insensitive URL recovery is impossible client-side**; instead ship an **asset audit script** (Phase 3) that parses each PMX texture table and HEAD-checks the exact URLs, failing CI/PR review before a broken model is listed.
4. Upstream fix (outside this repo): redeploy `Phoshco/ww` Pages and rename `Tex\cheek_00.tga` reference or file. Our viewer can only report it.

---

## 4. Architecture assessment & recommendation

### 4.1 Upstream structure and problems

| Area | Finding | Evidence |
|---|---|---|
| Monolith | `src/scene/sceneBuilder.ts` is 2,151 lines inside one `buildWithApi` closure: data fetch, search, lights, cameras, loading, posing, physics, background/video, input, state store wiring. README states “All code is written in sceneBuilder.ts”. | `wc -l`, README |
| Not reproducible from a clone | Imports `../../res/assets/extras.json` and `../fb` but both `res/*` and `src/fb.ts` are git-ignored; only the *build output* `docs/res/` is committed. A fresh clone cannot build. | `.gitignore:130-131`, `sceneBuilder.ts:65, 69` |
| Mixed Babylon versions | `@babylonjs/core 8.45.3` with `@babylonjs/loaders/materials 8.30.5` (lockfile). babylon-mmd 1.1.0 requires `@babylonjs/core = 8.45.3` exactly; 1.2.0+ requires core `^9`. `package.json` uses `^` ranges, so `npm install` without the lock would pull incompatible pairs. | `package-lock.json`, `npm view babylon-mmd peerDependencies` |
| Build tooling | Webpack 5 + ts-loader + eslint-on-build; output into `docs/` committed to `main` for Pages. | `webpack.config.ts:9-19` |
| Copyrighted content in repo | Motions, camera data, third-party music, a PV video and stage models are committed under `docs/res/`. | file listing |
| Hard-coded data source | `baseUrl` constant; game list and tab enum hard-coded in types and UI (`sceneApi.ts:33, 37`). Adding a game requires code changes. | `config.ts:1`, `sceneApi.ts` |
| Errors swallowed | `safeLoadBvmd` returns `undefined` on failure (`:380-387`); `createMmdModel` failures only logged (`:506-512`); texture failures only logged. | — |
| Mobile | `new Engine(canvas, false, {...}, true)` → `adaptToDeviceRatio = true` renders at full DPR (3× on many phones); MSAA ×4 + HDR + chromatic aberration; `doNotHandleContextLost: true` means a mobile GPU reset kills the page; 4096² textures. Particles are disabled on mobile, nothing else scales. | `src/index.ts:45-55`, `sceneBuilder.ts:884-895` |
| Dead code | `MirrorTexture` ground material is created but the ground uses `ShadowOnlyMaterial`. | `sceneBuilder.ts:490-502` |
| Random default motion | Every load picks a random track (`:296`), which makes visual bug reports non-reproducible. | — |

What upstream does well and we keep: `LoadAssetContainerAsync` + `pluginOptions.mmdmodel`, `SdefInjector.OverrideEngineCreateEffect`, `RegisterDxBmpTextureLoader`, explicit `.tga` loader import, `StreamAudioPlayer` with `preservesPitch`, fuzzy search (MiniSearch), the per-model `exception` idea (generalised as `load` options), and the pose controller's local-space math (reference for a later phase).

### 4.2 Recommended stack

| Layer | Choice | Rationale |
|---|---|---|
| Build | **Vite 8** (Node ≥ 20.19 / 22.12) | Fast dev server, native ESM, simple static output for GitHub Pages (`base: './'`). |
| Language | **TypeScript 5.9.x, `strict`** (`tsc --noEmit` gate) | TS 7 (native compiler) is new; adopt only after the toolchain is verified. |
| Styling | **Tailwind CSS v4** via `@tailwindcss/vite` | Utility classes keep UI modules self-contained; no CSS-in-JS runtime. |
| 3D | **@babylonjs/core 9.x + babylon-mmd 1.3.0**, all `@babylonjs/*` packages **pinned to one exact version** satisfying babylon-mmd's peer range (`^9.15.0`) | Current, maintained line. Fallback if Phase 2 hits regressions: babylon-mmd `1.1.0` + `@babylonjs/*` `8.45.3` exact (known-good upstream pair). |
| Physics | babylon-mmd WASM physics (Bullet), **lazy-loaded** on first toggle; single-threaded build (no COOP/COEP on Pages) | Keeps first load light on mobile. |
| UI | Framework-free TypeScript modules + a tiny typed store (no React/Preact) | Small surface, no framework churn for future agents; revisit only if UI complexity demands it (record as ADR). |
| Validation | `models.json` validated at runtime with a hand-written type guard or `zod` (decide in Phase 2) + `public/models.schema.json` for editors | Bad config must fail loudly with a readable UI message. |
| Deploy | GitHub Actions → `actions/deploy-pages` (no committed build output) | Unlike upstream, `dist/` is never committed. |

### 4.3 Proposed module layout

```
src/
  main.ts              bootstrap only (create engine → app → ui)
  app/                 composition root: config, typed store, actions, hash router
  scene/               engine/scene lifecycle, cameras (orbit + MMD camera, reset), background, quality profile
  loaders/             models.json manifest, remote + local (File/folder) model loading, motion/audio loading,
                       texture diagnostics
  rendering/           light rig presets, image processing (tone mapping/exposure/contrast), material normalizer,
                       outline control
  physics/             lazy WASM physics init + toggle
  ui/                  DOM components only (panels, search, toolbar, toasts); talks to app/ actions, never to Babylon
  shared/              types, errors, logger, small pure utils
public/
  models.json          character/motion manifest (URLs only, no assets)
  models.schema.json   JSON Schema for editor validation
```

Dependency direction (enforced by review, later by lint rule): `ui → app → {scene, loaders, rendering, physics} → shared`. Full rules: `AGENTS.md §2`.

---

## 5. Reproduction kit (for any agent re-checking these findings)

No copyrighted file is needed in this repo. Work in a scratch directory outside the repo:

```bash
# 1. Live texture audit for a model (parses the PMX texture table, HEAD-checks each URL)
curl -sO https://phoshco.github.io/ww/chars/Lucielle/Lucielle.pmx
#    then run the PMX texture-table parser (spec'd as scripts/audit-textures in PLAN Phase 3)

# 2. Compare live vs. repo folder case
curl -s -o /dev/null -w '%{http_code}\n' "https://phoshco.github.io/ww/chars/Lucielle/TEX/T_R2T1LuxierMd10011Face_D_noalpha.png"  # 200 (stale deploy)
curl -s -o /dev/null -w '%{http_code}\n' "https://phoshco.github.io/ww/chars/Lucielle/tex/T_R2T1LuxierMd10011Face_D_noalpha.png"  # 404

# 3. Asset repo history without downloading blobs
git clone --filter=blob:none --no-checkout https://github.com/Phoshco/ww.git && cd ww && git log -- chars/Lucielle
```

If a future probe shows Lucielle's `tex/…` URLs returning 200, the upstream deploy has caught up; re-run the audit and update this section (only `Tex\cheek_00.tga` should remain broken).
