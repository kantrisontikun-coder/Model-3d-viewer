# SPEC — Web 3D MMD Model Viewer

> Version: **2.2** (2026-12-18, Phase 5 redesign decisions D17–D25, §12) · Status: **Agreed with owner** (decision interviews after Phase 1 and Phase 4).
>
> This is the single functional/technical specification. Rules for *how* to work live in
> [`AGENTS.md`](AGENTS.md); the evidence behind rendering decisions lives in
> [`docs/UPSTREAM_AUDIT.md`](docs/UPSTREAM_AUDIT.md). Owner decisions are recorded in §11 — do not
> reverse them without asking the owner. Change this file through a reviewed commit, never silently
> inside an implementation commit.

## 0. Goals and non-goals

**Goals**

1. A clean, modular rewrite of [`Phoshco/model-viewer`](https://github.com/Phoshco/model-viewer) (MIT) that **looks and behaves like the original by default** (layout, background, stage, lighting, character panel, posing, reference sheet).
2. Fix the rendering bugs **per character, without changing the look of characters that already render well**: missing textures (Lucielle) and overexposure (Mint). See audit §2–3.
3. Make failures visible (English warning instead of a silent white model).
4. Smooth on phones and tablets (iPhone, iPad, Android) as well as desktop.
5. Character list follows the upstream lists **automatically**; our repo only stores small *override* fixes.
6. Static deploy to GitHub Pages via GitHub Actions.
7. Documentation that lets any AI agent continue the work safely.

**Removed from version 1 (owner decision)** — do not implement unless the owner re-enables them:

- Dance motions, music, camera motions, the playback bar, the track (🎵) panel, loading `.vmd`/`.bvmd`/audio files. (Owner may reconsider later → `PLAN.md` backlog.)
- Physics (🌬 button).
- Second character side by side (➕ button).
- The ☕ support button (no replacement button).
- View counter / analytics (upstream Firebase). *Re-enabled in a narrow form in Phase 6: an optional GoatCounter page counter, D26 / ADR 0003.*
- Extra “hide all UI” (Zen mode) and “reset camera” buttons (double-tap covers reset, §4.4) — confirmed again for Phase 5 (D18).
- A PMX → `.bpmx` converter (opening a `.zip` already works on every device, D19).

**Private library** (D29): models the owner downloaded live in the owner's private repositories, not here (§13).

**Never**: commit models, textures, motions, audio, video, or game art into this repository (`AGENTS.md §3`).

## 1. Tech stack

| Concern | Decision |
|---|---|
| Build / dev server | Vite 8, static output in `dist/` (never committed) |
| Language | TypeScript 5.9.x, `strict: true`, `noUncheckedIndexedAccess: true` |
| Styling | Tailwind CSS v4 (`@tailwindcss/vite`) |
| 3D engine | `@babylonjs/core` 8.45.3 (+ `@babylonjs/materials` 8.45.3 for `ShadowOnlyMaterial`) — **all `@babylonjs/*` pinned to one exact version** |
| MMD | `babylon-mmd` **1.1.0** + `@babylonjs/*` **8.45.3** (exact; the original site's pair). 1.3.0 + 9.15.0 was tried first and breaks shadow-receiving materials — see `docs/adr/0001-pin-babylon-8-45-3.md` |
| Zip reading (local loader) | `fflate` (small, no dependencies) |
| Fuzzy search | `minisearch` (same as upstream) |
| UI | Framework-free TS DOM modules + typed store (`src/app/store.ts`) |
| Icons / font (Phase 5) | `lucide` 1.94.0 (per-icon imports), `@fontsource-variable/inter` 5.3.2 (self-hosted) — `docs/adr/0002-lucide-icons-and-inter-font.md` |
| Routing | Hash routing: `#/<characterSlug>[/<skinSlug>]` |
| Package manager | npm with committed `package-lock.json`; Node ≥ 22.12 |
| UI language | **English only** (all labels, messages, warnings) |

Dependency upgrades of Babylon or babylon-mmd are their own commit, with the visual check from §9.

## 2. Data sources

### 2.1 Upstream (read live, never copied)

All URLs are relative to `UPSTREAM_BASE = "https://phoshco.github.io/"` (CORS `*`, case-sensitive paths, `max-age=600`). Audit §1.

| Data | URL (relative to `UPSTREAM_BASE`) |
|---|---|
| Character lists | `gi/genshin.json`, `hsr/hsr.json`, `zzz/zzz.json`, `ww/wuwa.json`, `hna/hna.json`, `nte/nte.json` |
| Skin lists | `gi/skins.json`, `hsr/skins.json`, `zzz/skins.json`, `ww/skins.json`, `hna/skins.json`, `nte/skins.json` |
| Extra characters (Paimon, Pom-Pom, Bangboo, Abby) | `model-viewer/res/assets/extras.json` |
| Models + textures | `<entry.directory>/<entry.pmx>` |
| Portraits | `<entry.image>` |
| UI art from the original (element/weapon/rarity icons, loading GIFs, sort icons, panel mascots) | `model-viewer/res/assets/…` (same relative paths upstream uses with `resUrl()`) |
| Background images | `model-viewer/res/stages/hoyo.png`, `hoyo_dark.png` |
| Element stage spheres | `model-viewer/res/stages/GenshinCharacterSphere/CharacterSphere_<Element>V.pmx` (+ its `textures/`) |
| Particle texture | `model-viewer/res/assets/flare.png` |

Upstream entry shape (`BaseCharData`, audit §1.3): `id` (first digit = game: 1 GI, 2 HSR, 3 ZZZ, 4 WuWa, 5 HNA, 6 NTE), `name`, `weaponType`, `element`, `gender`, `rarity`, `directory`, `image`, `pmx`, optional `region`, optional `exception` (→ load without skeleton/morph). Skins share the base character's `name` and `image`; they differ by `directory`.

Behaviour:

- Lists are fetched in parallel at startup; each game loads independently (one failing list shows a warning and leaves the others usable).
- Entries are validated with a type guard; malformed entries are skipped with a console warning (not shown to users unless all fail).
- If upstream is unreachable: full-screen English message (“Character data could not be loaded from phoshco.github.io. Check your connection or try again later.”) with a Retry button. The owner accepted this dependency risk (§11).
- Upstream UI art (including the toolbar icons ☰, ☀, mascot, filter/sort/search icons) is referenced by URL only, so the UI looks identical. Buttons that are new in this project (light panel, open local model) get our own SVG icons in the same style.

### 2.2 Our overrides file — `public/overrides.json`

The only character data stored in this repo. It **fixes or adjusts** upstream entries; it never duplicates the whole list. Validated at startup and by `npm run validate:overrides`; JSON Schema in `public/overrides.schema.json`.

```jsonc
{
  "$schema": "./overrides.schema.json",
  "version": 1,
  "models": {
    // key = the upstream model "directory" exactly (unique per character AND per skin)
    "ww/chars/Lucielle": {
      "textureRewrite": [
        // applied to each texture path from the PMX before the URL is built
        { "from": "tex/", "to": "TEX/", "match": "prefix-ignore-case" }
      ],
      "note": "Upstream Pages serves TEX/ but the PMX references tex/ (audit §3). Remove when upstream redeploys."
    },
    "nte/chars/Mint/Mint": {
      "render": { "lightPreset": "depth" },   // values decided in Phase 2 from A/B screenshots
      "note": "Overexposed under the classic rig (audit §2)."
    },
    "nte/chars/Mint/Mint_swimsuit": {
      "skinName": "Swimsuit"                  // optional display name (default: derived from folder, §4.3)
    }
  },
  "characters": {
    // key = "<game>/<upstream name>", e.g. "wuwa/Lucielle"
    "nte/Mint": { "aliases": ["mint"] }        // optional extra search terms
  },
  "hidden": [],                                // directories to hide (broken beyond repair)
  "extraEntries": []                           // future: entries not in upstream (requires owner-approved host)
}
```

Rules:

- `textureRewrite` rules are explicit and per model. **No automatic case-guessing or retry loops** (they hide real problems and multiply requests). `match` ∈ `prefix` | `prefix-ignore-case` | `exact` | `exact-ignore-case`. `from`/`to` use `/` separators (PMX `\` is normalised first).
- `render` values are clamped to the ranges in §3.4; unknown keys → warning.
- Overrides referencing a directory that no longer exists upstream → console warning (and listed by `validate:overrides --online`).
- One fix in this file applies to every visitor (owner: “fix once”).

## 3. Rendering

### 3.1 Scene (as upstream)

Ported from upstream `sceneBuilder.ts` with the same values unless noted:

- `SdefInjector.OverrideEngineCreateEffect`, `RegisterDxBmpTextureLoader`, `.tga` loader, `mmdOutlineRenderer`.
- Background `Layer` with `hoyo.png` (light) / `hoyo_dark.png` (dark), cover-fit on resize; theme from `prefers-color-scheme`, toggled by ☀.
- Element stage sphere (`CharacterSphere_<Element>V.pmx`, stage material builder with black specular) and particle system (desktop only), following upstream rules: Genshin → character element; HSR/HNA → `HSR`; ZZZ/WuWa/NTE → `Universal`. Toggled by the mascot button (upstream “Paimon” button).
- Ground with `ShadowOnlyMaterial` (alpha 0.4) and a 1024 PCF shadow generator. (Upstream's unused `MirrorTexture` is dropped.)
- Orbit camera with upstream defaults (target `(0,10,0)`, position `(0,10,-30)`, limits 1–100, pinch tuned for mobile).

### 3.2 Light & image — **classic rig is the default**

Default `classic` preset = exactly upstream (audit §2.3):

| Setting | Value |
|---|---|
| Hemispheric | intensity 0.4, `groundColor (1,1,1)`, specular black |
| Directional | intensity 0.8, direction `(0.5,-1,1)`, position follows the model's center bone |
| Post pipeline | `DefaultRenderingPipeline` HDR, MSAA ×4 (desktop), FXAA, chromatic aberration 1, vignette (weight 0.5), tone mapping **off** |

Other presets (only used through the panel or per-model `render.lightPreset`):

| Preset | Hemispheric (intensity / ground) | Directional | Purpose |
|---|---|---|---|
| `depth` | 0.30 / (1,1,1) | 0.70 | Restores toon shading for models that clamp flat under `classic` (Mint). Total = 1.0 (audit §2.3 table) |
| `depth-strong` | 0.30 / (0.35,0.35,0.40) | 0.75 | Light-coloured outfits that still look flat under `depth` |

Exact numbers are confirmed in Phase 2 with before/after screenshots and recorded here.

When a model is loaded, the effective settings are: `classic` → per-model `render` overrides (`overrides.json`) → the user's own panel tweaks (local device only, §5). Switching characters re-applies this chain, so a Mint fix never leaks onto other characters.

### 3.3 Materials

- **Default material callback = upstream behaviour** (`sceneBuilder.materials.ts`: `forceDepthWrite`, `useAlphaFromDiffuseTexture`, `hasAlpha`, alpha-blend → alpha-test-and-blend with cutoff 0.01) so existing characters look identical. Named `alphaMode: "classic"`.
- Per-model `render.alphaMode` ∈ `classic` | `auto` (babylon-mmd evaluation) | `opaque` | `blend` | `test` for models that break under `classic` (audit §2.6).
- Material Normalizer (`src/rendering/materialNormalizer.ts`) applies per-model/panel settings at runtime without reloading:

| Setting | Effect | Default |
|---|---|---|
| `diffuseScale` (0.3–1.2) | Multiplies PMX diffuse **and** ambient (shader uses `clamp(diffuse+ambient)`, audit §2.3) | 1.0 |
| `ambientScale` (0–1) | Ambient only (visible only when diffuse < 1) | 1.0 |
| `sphereAddStrength` (0–1) | Weight of additive sphere maps | 1.0 |
| `specularScale` (0–1) | Multiplies PMX specular colour (models with a white, low-power specular look washed out, e.g. Mint swimsuit) | 1.0 |
| `toon` (`on`/`off`) | Keep/remove toon ramps | `on` |
| `outline` (`on`/`off`), `outlineScale` (0–3) | Outline visibility and width | on, 1.0 |

- **No global `scene.freezeMaterials()` / `blockMaterialDirtyMechanism`** (audit §3.4). Performance freezing, if needed, must be scoped and undone before any material/texture change.

### 3.4 Override value ranges (`render` block)

`lightPreset` ∈ {`classic`,`depth`,`depth-strong`}; `hemiIntensity` 0–1.5; `hemiGround` RGB 0–1; `dirIntensity` 0–1.5; `exposure` 0.3–2.0; `contrast` 0.5–2.0; `toneMapping` ∈ {`none`,`khr-pbr-neutral`,`aces`}; `chromaticAberration` 0–2; plus the Material Normalizer keys above.

### 3.5 Texture & load error reporting

- `src/loaders/textureDiagnostics.ts` records every diffuse/sphere/toon texture that failed for the current model (requested URL, material name).
- Approach (verify against babylon-mmd 1.3 in Phase 2): subclass `MmdStandardMaterialBuilder`, wrap `loadDiffuseTexture`/`loadSphereTexture`/`loadToonTexture`, and record when a PMX-declared texture ends up missing. `textureRewrite` is applied in the same layer (URL preprocessing scoped to the current model's base URL).
- UI: an English warning chip next to the character name, e.g. “⚠ 25 textures missing”, opening a list of paths with the hint “Texture files were not found on the host (paths are case-sensitive).”
- Model load failure → toast “Couldn't load <Name>. <reason>” + Retry. Nothing fails silently.

### 3.6 Performance & quality (all devices)

- Engine: `doNotHandleContextLost: false`; on context loss show “Graphics were reset — reloading model…” and restore.
- **Automatic quality** (default on phones/tablets; `src/scene/quality.ts`): monitor FPS; if it stays below ~40 for 2 s, raise hardware scaling level in steps (100 → 85 → 70 → 60 % of device pixels); go back up a step after ~6 s above 55 FPS. Model loading pauses the measurement for 3 s. Lighting and colours are unchanged. Desktops stay at full resolution.
- Settings switch **“High quality”** (light panel → Advanced, stored on the device) forces full resolution and MSAA ×4; the panel shows the current resolution.
- Particles stay desktop-only (as upstream). MSAA on desktop, FXAA only on mobile.
- Target: iPhone and iPad (Safari), Android (Chrome), desktop (Chrome/Edge/Safari/Firefox).

## 4. UI (original layout, English)

> **Phase 5 replaced the layout** with the “Dark Glass Studio” UI in §12 (owner decision D17). §4.1, §4.2 and §4.6 below describe the Phase 2–4 layout and are kept for history; what still holds from §4: outfit labels and pictures (§4.3), camera gestures (§4.4, the hint text is now a one-time toast), routing (§4.5).

### 4.1 Layout — as upstream

Top-left: ☰ (character panel), ☀ (theme), character name + skin strip (§4.3) + texture warning chip. Left toolbar column (upstream grid, 50×50 touch targets): mascot (stage on/off), 🕴 pose, ⟲ reset pose (visible in pose mode), 🖼 reference sheet, 💡 light panel (new), 📂 open local model (new). Top-right: hint text. Bottom corner: credit text (§4.6). No playback bar.

### 4.2 Character panel — as upstream

- Game tabs: **Genshin, HSR, ZZZ, WuWa, HNA, NTE** (a tab with no entries is hidden; new games can be added by config).
- Filters per tab as upstream `filterDefs.ts` (rarity, element, weapon; icons from upstream URLs), gender where upstream had it, sort by name / newest (ascending/descending toggle).
- Search box: fuzzy (MiniSearch, fuzzy 0.2, prefix), over name + `aliases` from overrides.
- Grid of portraits (lazy loaded). Characters with skins show a small skin marker (as upstream) and, when selected, their skins as choices.

### 4.3 Skin picker (new)

- When the current character has skins, a horizontal strip under the name lists **all** outfits (`Default`, then each skin); one tap loads that outfit directly (replaces upstream's cycle-through button).
- Skin label: `overrides.models[dir].skinName` if set, else derived from the last folder segment: strip a leading `<CharacterName>_`/`<CharacterName>-`, replace `_`/`-` with spaces, insert a space before trailing digits, Title Case (`Mint_swimsuit` → “Swimsuit”, `Skin1` → “Skin 1”, `Acheron - Red Form` → “Red Form”). Non-Latin names are kept as-is.
- Skin icons: the first time an outfit is displayed, the app captures a small (≈128 px) face/upper-body snapshot (temporary camera aimed from the `頭` head bone) and stores it on the device (IndexedDB, keyed by directory + PMX file, because two outfits can share a folder). Outfits never opened show the character portrait with the skin name. Snapshots are never uploaded or committed.
- Deep link `#/<character>/<skin>` opens a specific outfit.

### 4.4 Camera

- One-finger orbit, pinch zoom, two-finger pan (upstream settings).
- **Double click / double tap on the canvas resets the camera** to the front full-body view (upstream's double-tap switched to the dance camera; with no motions it now acts as reset).
- Hint text: “Double click / tap to reset camera.” — top-right as upstream on tablets/desktop; bottom-left on phones (upstream's position overlaps the name and outfit buttons on narrow screens).

### 4.5 Routing & defaults

- `#/<slug>` where slug = upstream normalisation (lower-case, remove non-alphanumerics); fuzzy match like upstream (`#/kazuha` → Kaedehara Kazuha). Unknown slug → best fuzzy match, else the start screen with a short note.
- No slug: the **start screen** (D28) — “Open your model” and “Browse fan gallery”; no game character is loaded. (Until 2026-12-21 the default was Hu Tao, D11.)
- If the fan gallery lists cannot be loaded, the site still starts (warning toast); own models keep working.
- The hash updates when the character/skin changes (shareable link).

### 4.6 Credit text

Since 2026-12-21 (D28) the credit to Phoshco/model-viewer sits in the Info popover and the fan gallery footer, and in `LICENSE` (what MIT requires); the main screen and the reference-sheet footer (“Made with <site name>”) carry our own name only.

## 5. Light panel (💡)

Since Phase 5 this is the **Light** tab of the inspector (§12.3). Bottom sheet on phones, side panel on desktop; applies changes live.

- **Simple (default view):** three sliders — **Brightness** (exposure, 0.5–1.5), **Depth** (blends from `classic` towards `depth-strong`: lowers hemispheric light / darkens ground colour, 0–1), **Outline** (width 0–3, 0 = off).
- **Advanced (collapsed):** light preset, hemispheric intensity + ground colour, directional intensity, contrast, tone mapping, chromatic aberration, `diffuseScale`, `ambientScale`, `sphereAddStrength`, `specularScale`, toon on/off, alpha mode, **High quality** switch.
- The 💡 button shows a small dot while this device has its own settings (so a changed look is never a mystery). Esc closes the panel.
- Buttons: **Reset** (back to the character's defaults), **Copy fix as JSON** (produces the `render` block for `overrides.json`, for the agent who will make the fix permanent).
- User tweaks are stored **only on this device** (`localStorage`), as global preferences; they are not per-character and never change what other visitors see. Permanent per-character fixes go into `overrides.json` (AGENTS.md §4).

## 6. Pose mode (🕴) — port of upstream

- Port upstream `PoseController` (`sceneBuilder.ts:518-810`): curated humanoid bone list, handle spheres in a utility layer, rotation gizmo, local-space rotation math, click-vs-drag detection, reset (⟲) restoring the rest pose.
- Disabled (button greyed) when the model has no posable skeleton (e.g. `exception` models).
- Must work with touch on phones/tablets (handles large enough to tap): on touch devices handles are 0.6 units (upstream 0.35) and a tap selects the nearest handle within 28 CSS px; the gizmo is larger.
- Pose is kept while switching camera views; cleared when the character changes.
- Differences from upstream (Phase 4): IK solving is switched off for every model as soon as it is shown (v1 has no motions, so IK only ever re-solved the rest pose; with it on, some local models fold their knees backwards through the clothes, and pose mode's knee/leg handles would do nothing); reset pose restores the rest pose directly instead of calling babylon-mmd's private `_resetPose`; a double tap on a handle does not reset the camera.
- Code: `src/features/pose/poseController.ts` (port), `src/app/poseMode.ts` (store wiring).

## 7. Reference sheet (🖼)

Since Phase 5 the layouts are listed in the inspector's **Reference sheet** tab (§12.3); progress and the preview open as a dialog. With the **Cutout** background the sheet has no page or panel fills and the PNG is transparent around the model (D24). Layouts:

| Mode | Content |
|---|---|
| **Design Sheet** (default) | Upstream layout exactly (`referenceSheet.ts`): large front, face + 1/4 & 3/4 face, 6-view turnaround, detail shots (footwear, front/back details, back of head) |
| **4 views** | Front, 3/4 front, side, back |
| **8 views** | Every 45° around the character |
| **16 views** | Every 22.5° around the character |

- Output: **one PNG** containing all views, each labelled (view name) with the character (and skin) name in the header; download on desktop, share/save sheet on mobile (Web Share API with file when available, else download).
- Background: plain colour following the light/dark theme (no logo, no stage, no UI).
- Uses the current pose if pose mode changed it; framing from the model's bounding box/head bone as upstream.
- Rendering at a fixed capture height (upstream `CAPTURE_H` = 1800 px; 1200 px on phones/tablets for memory), reduced automatically on devices whose max texture size is too small. The composed canvas is scaled to stay under ~16 M pixels (Safari's canvas limit); upstream's 2× would fail on iPhone.
- Implementation notes (Phase 4): only the model's own meshes are captured, with a temporary camera (the live camera never moves); stage sphere, ground, particles and the background image are left out, and tiles use the panel colour of the current theme. Light theme = upstream's sheet colours; dark theme is new. After capturing, a preview dialog offers **Share / Save to Photos** (Web Share with a file, from a tap — browsers block sharing that isn't started by the user) and **Download PNG**.
- Snapshots (sheet and outfit pictures) run one at a time through `ViewerScene.withPlainCapture`.
- **Sheet details (Phase 6, D27):** a collapsible “Sheet details” box in the tab: **Title** (replaces the model name in the header and the file name), **Notes** (up to 400 characters, 3 wrapped lines; Thai/CJK wrap by character), **Colours** (up to 8 swatches with hex codes) and **Watermark** (faint diagonal text repeated over the whole sheet, models included). Title, notes and colours belong to the shown model and are dropped when another model is shown; the watermark is stored on the device (`mv.sheetWatermark.v1`). Notes/colours add a 168-unit strip above the footer; without them the sheet is unchanged. Code: `src/features/referenceSheet/details.ts`, `src/ui/inspector/sheetDetails.ts`, `SheetDetails` in `src/app/state.ts`.
- Not ported: upstream's QR code in the header (needs the `qrcode` package, not in §1); the model link is printed in the footer instead. Ask the owner before adding it.
- Code: `src/features/referenceSheet/` (views, capture, draw, compose), `src/app/referenceSheets.ts`, `src/ui/inspector/sheetTab.ts`, `src/ui/overlay/sheetDialogs.ts`.

## 8. Open local model (📂)

Since Phase 5: the **Open model** button in the HUD and the inspector's **Open model** tab (§12.3); page-wide drop and the several-models chooser are unchanged.

Everything stays on the device; nothing is uploaded.

| Input | All devices | Desktop extra |
|---|---|---|
| `.zip` containing a model folder (`.pmx`/`.pmd` + textures) | ✅ file picker / drag & drop | — |
| `.bpmx` single file | ✅ | — |
| `.vrm` avatar (VRM 0.x / 1.0, Phase 6, ADR 0004) | ✅ (also inside a zip) | — |
| Folder | — | ✅ drag & drop folder or folder picker |

- Zip is unpacked in memory with `fflate`; files are passed to babylon-mmd as reference files (paths preserved). If several `.pmx` files are inside, the user picks one.
- Local models get the same features (lighting panel, pose, reference sheet, texture diagnostics). They are listed as “Local model” and disappear on reload; object URLs are revoked on dispose.
- Large-file guard: warn above ~300 MB uncompressed on mobile.
- VRM (Phase 6): loaded with Babylon's glTF loader (lazy chunk), glTF/unlit fallback materials with a light MToon look (shade colour ramp + outline from the file's MToon settings, light follows the camera; `src/loaders/vrmToon.ts`), scaled to MMD units and turned to face the camera; posing (same 19 joints by VRM humanoid name), reference sheets and outfit picture work; the light panel and texture diagnostics do not apply. No full MToon (textures for shade/rim/matcap), spring bones or expressions (ADR 0004). Code: `src/loaders/vrm.ts`, `ViewerScene.showVrm`, `src/features/pose/poseBones.ts`, `src/scene/modelPoints.ts`.
- Implementation notes (Phase 4): files are handed to babylon-mmd with `webkitRelativePath` set to their path in the zip/folder (texture lookup is case-insensitive there). Zip file names that are not flagged UTF-8 (zips made on Japanese/Chinese/Korean Windows) are decoded as UTF-8, Shift_JIS, GBK, Big5 or EUC-KR — whichever makes the most PMX/PMD texture paths resolvable. `__MACOSX/`, `._*`, `.DS_Store`, `Thumbs.db` are ignored. On touch devices the picker has no type filter (iOS greys out unknown types such as `.bpmx`); the folder picker and page-wide drop are offered on desktop (fine pointer). A local model shows a “Local model” badge, clears the page link, and keeps the current stage. Code: `src/loaders/localFiles.ts`, `loadLocalModelContainer` in `src/loaders/modelLoader.ts`, `src/app/localModels.ts`, `src/ui/inspector/localTab.ts`, `src/ui/overlay/localDialogs.ts`.

## 9. Deployment & quality gates

- `.github/workflows/deploy.yml`: on push to `main` + manual: `npm ci` → `npm run typecheck` → `npm run lint` → `npm run build` → `actions/upload-pages-artifact` (`dist`) → `actions/deploy-pages`. Permissions `pages: write`, `id-token: write`, `contents: read`; concurrency group `pages`.
- `.github/workflows/ci.yml`: the same checks on pull requests.
- Vite `base: './'`. Site: `https://kantrisontikun-coder.github.io/Model-3d-viewer/` (public). Owner enables *Settings → Pages → Source: GitHub Actions* once (agent gives click-by-click steps).

| Gate | Command | When |
|---|---|---|
| Type check | `npm run typecheck` (`tsc --noEmit`) | Every code commit |
| Unit tests | `npm test` (Node's own test runner, `tests/`) | Every code commit |
| Library flow | `npm run smoke:library -- <url>` (Playwright, desktop + iPhone 13, a stand-in for GitHub, original box figures) | Library changes; CI on every push |
| Build | `npm run build` | Every code commit |
| Lint | `npm run lint` | Every code commit |
| Overrides | `npm run validate:overrides` (`--online` also checks directories exist upstream) | Every change to `public/overrides.json` |
| Asset audit | `npm run audit:assets -- <character or directory>` — parses the PMX texture table, HEAD-checks each URL, prints missing files and a suggested `textureRewrite` rule | When fixing a character |
| Visual check | Playwright (headless Chromium) screenshots: default vs. override for affected characters; saved to git-ignored `local-assets/screenshots/` and shown to the owner, **not committed** | Rendering changes |
| Forbidden files | `git diff --cached --name-only` shows no asset files | Every commit |

## 10. Credits & licensing

- Code: MIT (`LICENSE`), with attribution to `Phoshco/model-viewer` (MIT, © 2024 Phoshco).
- Libraries: Babylon.js incl. `@babylonjs/loaders` (Apache-2.0), babylon-mmd (MIT, © noname0310), MiniSearch (MIT), fflate (MIT), Tailwind CSS (MIT), Vite (MIT).
- Models, textures, UI art and backgrounds are loaded from `phoshco.github.io` at runtime and remain their owners' property; none are stored in this repository. The owner uses the site non-commercially (§11); the Info popover says so and that the site is not affiliated with any game publisher (D26).

## 11. Owner decisions (2026-12-17)

| # | Decision |
|---|---|
| D1 | Remove dance/music/playback/motion loading, physics, second character, ☕ button, analytics from v1. Motions may be reconsidered later. |
| D2 | Keep original posing (🕴 + reset) — port as-is. |
| D3 | Keep original reference sheet and add 4/8/16-view modes; one labelled PNG; plain background; Design Sheet is the default. |
| D4 | Load models, lists, art and backgrounds from the upstream host `phoshco.github.io`; follow its character lists automatically; accept the dependency risk; accept that visitors can download model files. |
| D5 | Fix broken upstream characters with per-model rules in `public/overrides.json` (first: Lucielle texture path; Mint lighting). Fix once, applies to everyone. |
| D6 | Keep the original look: background, stage spheres, particles, layout, **classic lighting as default**; extra lighting options are opt-in. |
| D7 | Same game tabs, filters, sort and search as upstream. |
| D8 | Skins chosen directly from a strip of outfits (with auto-captured icons cached on the device). |
| D9 | Light panel: 3 simple sliders + Advanced; tweaks stay on the user's device. |
| D10 | Double click/tap resets the camera; no extra hide-UI / reset buttons. |
| D11 | Default character Hu Tao; shareable `#/<name>` links with fuzzy matching. |
| D12 | Local model loading works the same on desktop and mobile via `.zip` and `.bpmx`; desktop can also drop folders. |
| D13 | Automatic quality reduction on slow devices + “High quality” switch. |
| D14 | English-only UI. Small credit text in a corner; no credits button. |
| D15 | Public site on this repo's GitHub Pages. Test on iPhone, iPad, Android and desktop. |
| D16 | Delivery order: Phase 2 core viewer → Phase 3 panel/camera/links/skin icons/mobile polish → Phase 4 pose, reference sheet, local loader. |

### Phase 5 decisions (redesign interview, 2026-12-18)

| # | Decision |
|---|---|
| D17 | New “Dark Glass Studio” UI (§12) replaces the upstream layout. **Only the UI changes**: background images, stage sphere, particles and classic lighting stay the default look of the 3D scene (D6 still holds for the scene). No switch back to the old layout. |
| D18 | Still no Zen mode and no camera reset button; double click/tap resets the camera. The reset-pose button stays (in the Pose tab). |
| D19 | No PMX → `.bpmx` converter; the Local tab opens `.zip` / `.bpmx` (+ folder on desktop) as today. Physics stays out (a slot is left in the Pose tab). |
| D20 | `lucide` icons and self-hosted Inter (ADR 0002). Game-art filter icons stay upstream URLs. Panels are always dark glass, also on light backgrounds. |
| D21 | Credits move into the Info popover and the catalog footer (no corner text). No donate link, no link to this project's GitHub. |
| D22 | Catalog: `All` + one pill per game that has entries (HI3/Ananta do not exist upstream; since D29 they come from the private library). Rarity shown per game (5★/4★ or S/A) plus **NPC** for upstream rarity 6; extras/local models have none. Element/weapon filters behind a “Filters” toggle, per game only. |
| D23 | Outfit pictures stay as they are (portrait until an outfit was opened once; no background preloading). The 14 upstream outfit folders with Chinese names get English `skinName` overrides. |
| D24 | Cutout background = transparent: checkerboard on screen, transparent PNG for the reference sheet. |
| D25 | Delivered in steps (tokens/HUD/camera → catalog → inspector → loading/polish) with desktop + iPhone + iPad screenshots after each; merged to `main` once all steps are approved. |

### Phase 6 decisions (income plan, 2026-12-19)

| # | Decision |
|---|---|
| D26 | The character catalog stays free and non-commercial (game characters and fan-converted models cannot be monetised). Phase 6 step 1: Info popover gets a non-commercial / no-affiliation note; optional **GoatCounter** visit counter (off unless `GOATCOUNTER_URL` is set, ADR 0003); Open Graph link preview with our own image (`public/og-image.png`, no game art); repo description and topics. |
| D27 | Phase 6 order (owner, 2026-12-19): step 1 small items (D26) → step 2 VRM support for the “own model” mode → step 3 reference-sheet customisation (name, notes, colour palette, watermark). Each step on its own branch, verified (typecheck, lint, build, CI smoke test on desktop + iPhone) before merging to `main`. |
| D28 | Own identity (owner, 2026-12-21, after “the site still feels like Phoshco”): a visit without a link opens on a start screen (open your own model / browse fan gallery) instead of Hu Tao; the game catalog is called **Fan gallery**; default background is Studio dark; Phoshco credit only in Info, gallery footer and `LICENSE`; “Hoyo” backgrounds renamed Night/Day sky. Name, logo and colours (owner pick, same day): **AvaSheet**, tagline “Your avatar, every angle.”, coral accent `#ff8a5c` (cyan stays for focus); figure-with-turnaround-arc mark. Single places: `src/shared/brand.ts`, `src/ui/kit/logo.ts` = `public/favicon.svg`, `public/og-image.png` (own art, no characters), `index.html`, `--color-accent` in `src/ui/theme.css`. Gallery characters keep their element colours on sheets and the loading ring; own models use the brand coral. |

### Private library decisions (2026-12-23)

| # | Decision |
|---|---|
| D29 | Honkai Impact 3rd and Ananta come from a **private library** only the owner can open: one private GitHub repository per game, used from phone and computer, whole games added at once (§13, ADR 0005). The models are never published. |
| D30 | The owner no longer aims at income with this site (game characters are a copyright risk); a paid product would be a separate site. Replaces the income goal of D26–D27; what was built stays. |

## 12. Phase 5 UI — “Dark Glass Studio” (target layout)

Audience: artists, cosplayers and 3D hobbyists using the viewer as a reference. English UI.

**Status.** Built in Phase 5 steps 1–4 and live since 2026-12-18 (owner approved).

**Look.** Glass panels `rgba(15,17,23,.72)` + `backdrop-filter: blur(16px)` + 1 px `rgba(255,255,255,.08)` border; indigo/cyan accent; Inter; Lucide icons (stroke 1.75). Tokens live in `src/ui/theme.css`. Panels stay dark on every background. Motion only answers an action (panels slide, pills highlight) and is turned off for `prefers-reduced-motion`.

**1. Top HUD.** Left: catalog button · character name + game badge · texture warning chip · outfit pills (round outfit picture + label, scrollable, only when there are several outfits; `Local model` badge for local files). Right: **Open model** button (Local) · **Info** popover (gestures how-to + required credits, D21).

**2. Catalog.** Desktop: 400 px drawer from the left, the 3D view stays visible. Phone: bottom sheet ≈ ¾ height, swipe down or ✕ to close. Pill bar `All` + games with entries, opens on the current character's game. Row: search · sort (Newest / Name, order toggle) · rarity quick filter (`5★ · 4★ · NPC` or `S · A · NPC`; on `All`: `5★/S · 4★/A · NPC`) · **Filters** toggle (element/weapon icons from upstream; game tabs only). Card: portrait, bottom gradient, name, 3 px rarity bar (5★/S gold, 4★/A purple, NPC red, none grey), outfit marker. Footer: credits.

**3. Inspector.** Slim icon rail on the right edge, collapsed by default. A rail icon opens a 300 px glass panel (phone: bottom sheet up to 60 % height, the tab icons repeat in its header, swipe down closes). Tabs: **Pose** (pose mode switch, reset pose; disabled without skeleton) · **Light** (§5 controls) · **Background** — one choice of Stage (element sphere + particles, the upstream default), Hoyo dark, Hoyo light, Studio dark, Studio light, Cutout (checkerboard on screen); stored on the device (`mv.backdrop.v1`) and kept across characters (upstream turned the stage back on for every character) · **Reference sheet** (§7 modes; transparent when Cutout is on) · **Open model** (§8). A future **Parts** tab is one more entry in `ui/inspector/inspector.ts` `TABS`. Scene side: `scene/backdrop.ts`.

**4. Camera pill.** Bottom centre: `Front · Side · Back · Ortho`. Front/Side/Back turn the camera to that side at the current zoom; Ortho toggles an orthographic (no perspective) view. Hidden while a phone sheet is open. The permanent hint text is removed; a one-time toast says “Double click or double tap to reset the camera.” on the first visit (stored on the device).

**5. Loading overlay.** Blurred dark glass over the scene; the character's portrait in a circle with an element-coloured progress ring; progress bar, percentage and status text. The random upstream GIFs are dropped. `app/loadingStatus.ts` keeps the state in the store and is also given to Babylon as the engine's loading screen, so Babylon never draws its own; `ui/overlay/loadingOverlay.ts` draws it.

**Code layout.** `src/ui/kit/` (DOM helper, icon helper, glass building blocks), `src/ui/hud/`, `src/ui/catalog/`, `src/ui/inspector/`, `src/ui/camera/`, `src/ui/overlay/` (loading, toasts, dialogs). The UI reads the store and calls `AppActions` only; camera views and ortho are new `ViewerScene` methods reached through `AppActions`. The loading screen moved from `scene/` to `app/loadingStatus.ts` + `ui/overlay/loadingOverlay.ts`.

## 13. Private model library (D29, ADR 0005)

For the owner only. Without a key nothing changes for a visitor and GitHub is never contacted.

**Storage.** Private repositories `model-library-hi3` (HI3) and `model-library-ananta` (Ananta) in the account the key belongs to; more games = one more entry in `shared/librarySetup.ts` plus `GAME_IDS`.

| Path in a library repository | Content |
|---|---|
| `library.json` | List: per model id, character, outfit, date, archive, part ids, size, model file, portrait id |
| `models/<archive>/<NN>.part` | One download (zip) in 16 MB parts; several models can share it |
| `portraits/<id>.txt` | 256 px WebP picture as a data URL |

**Connect.** Open model tab → *My library* → *Connect my library*: link to GitHub's key form (name, permission and expiry prefilled; the owner picks the repositories) and a hidden-text field. One of the two repositories is enough. Errors say what to do (wrong or expired key, repositories not picked, no connection).

**Add a whole game.** Pick many `.zip` files (also packs with several characters and zips inside zips), a folder on desktop, or drop several zips on the page while connected.

1. *Look through*: every `.pmx`/`.pmd`/`.bpmx` becomes a row; packs are split so each character is stored on its own. Weapons and props (no human bones) start unticked. `.rar`/`.7z` cannot be read in a browser: the row says to unpack first. VRM is not stored.
2. *Review*: names are guessed from file names (Chinese → English table for both games) and can be edited; the same character name groups models as outfits.
3. *Add*: each model is opened once for its picture and uploaded. Every finished model is saved at once; **Stop**, a lost connection or an error keeps the finished ones, and adding the same files again continues without uploading twice.

**Use.** Games with models get a tab with a lock in the gallery; search, outfits, pose, light and reference sheets work as for gallery characters. Links are `#/hi3kiana` (game + name, because HNA also has a Kiana) and only work on a connected device. Files are kept on the device after the first download. *This model* renames or removes the shown model; *Disconnect* forgets the key and the kept files on this device.

**Privacy.** The key stays in `localStorage` and goes to `api.github.com` only. The visit counter sees `#/library` for every library model.

**Limits.** GitHub: 100 MB per file (hence the parts), repository recommended below 1 GB. Removed models stay in the repository history.

**Code.** `shared/` libraryIndex, libraryNames, librarySetup · `loaders/` githubLibrary (REST client, retries, rate limits, conflicts), libraryFiles (store, download, rename, remove), libraryImport + splitArchive + modelInfo (look through downloads), blobCache · `app/` modelLibrary, libraryImporter, libraryActions · `ui/` inspector/librarySection, overlay/libraryDialogs.
