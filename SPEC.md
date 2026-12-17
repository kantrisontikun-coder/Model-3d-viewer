# SPEC — Web 3D MMD Model Viewer

> Version: 1.0 (Phase 1 baseline) · Status: **Approved scope for Phases 2–4, pending owner sign-off**
>
> This is the single functional/technical specification. Rules for *how* to work live in
> [`AGENTS.md`](AGENTS.md); the evidence behind the rendering decisions lives in
> [`docs/UPSTREAM_AUDIT.md`](docs/UPSTREAM_AUDIT.md). Change this file through a reviewed commit,
> never silently in an implementation commit.

## 0. Goals and non-goals

**Goals**

1. A clean, modular rewrite of an MMD (`.pmx` / `.bpmx`) web viewer inspired by `Phoshco/model-viewer` (MIT).
2. Correct, controllable rendering: no “flat white” overexposure (Bug #1) and no silent white models from missing textures (Bug #2).
3. Mobile-first UX: usable one-handed on a phone, UI never permanently covers the character.
4. Character list driven by `public/models.json` — adding/updating a character requires **no code change**.
5. Local loading of the user's own files (drag & drop / picker) — nothing is uploaded anywhere.
6. Static deploy to GitHub Pages via GitHub Actions.
7. Documentation that lets any AI agent (Claude, Google Antigravity, Codex, …) continue work safely.

**Non-goals (for now)**

- Hosting or redistributing any model, texture, motion, audio or video (see `AGENTS.md §3`).
- Analytics/telemetry (upstream used Firebase; we ship none).
- Accounts, servers, uploads, multiplayer.
- Upstream extras deferred beyond Phase 4: interactive joint posing, reference-sheet export, two-character scenes, video backgrounds (may be added later as separate specs).

## 1. Tech stack (decisions)

| Concern | Decision |
|---|---|
| Build / dev server | Vite 8, static output in `dist/` (never committed) |
| Language | TypeScript 5.9.x, `strict: true`, `noUncheckedIndexedAccess: true` |
| Styling | Tailwind CSS v4 (`@tailwindcss/vite`), no other CSS framework |
| 3D engine | `@babylonjs/core` 9.x — **all `@babylonjs/*` packages pinned to the same exact version** |
| MMD | `babylon-mmd` 1.3.0 (exact pin; its peer is `@babylonjs/core ^9.15.0`). Fallback pair if blocked: `babylon-mmd 1.1.0` + `@babylonjs/* 8.45.3` |
| Physics | babylon-mmd WASM physics, single-threaded, lazy-loaded on first enable |
| UI | Framework-free TS DOM modules + typed store (`src/app/store.ts`) |
| Routing | Hash routing (`#/c/<characterId>`, `#/c/<id>/s/<skinId>`), so no 404.html tricks are needed on Pages |
| Package manager | npm with committed `package-lock.json` |
| Node | ≥ 22.12 (matches Vite 8 engines) |

Dependency upgrades of Babylon or babylon-mmd are their own commit, with the visual regression check from §8.

## 2. Core viewer & rendering

### 2.1 Scene

- One `Engine` (WebGL2; WebGPU off by default), one `Scene`, `SdefInjector.OverrideEngineCreateEffect(engine)`, `RegisterDxBmpTextureLoader()`, `.tga` loader registered.
- Cameras: an orbit `ArcRotateCamera` (default) and an `MmdCamera` used only while a camera motion plays. Switching is explicit and reflected in the UI.
- Background: solid colour or gradient (light/dark theme), no image assets required. Optional ground with shadow-only material.
- Engine created with `doNotHandleContextLost: false`; on context loss show a toast and let Babylon restore. On restore failure offer “Reload model”.

### 2.2 Light rig (fixes Bug #1)

Invariant: **the sum of light contributions reaching a toon material must be able to fall below 1.0**, otherwise babylon-mmd's in-shader clamp erases all shading (audit §2.3).

| Preset | Hemispheric (intensity / groundColor) | Directional (intensity / direction) | Use |
|---|---|---|---|
| `mmd-balanced` (default) | 0.30 / (1,1,1) | 0.70 / (0.5,-1,1) | Closest to classic MMD look, sum = 1.0 |
| `mmd-depth` | 0.30 / (0.35,0.35,0.40) | 0.75 / (0.5,-1,1) | More visible form on light-coloured skins/outfits |
| `studio-soft` | 0.45 / (0.55,0.55,0.60) | 0.50 / (0.3,-1,0.8) | Pastel models that look too dark in `mmd-balanced` |
| `upstream-legacy` | 0.40 / (1,1,1) | 0.80 / (0.5,-1,1) | Reproduces upstream (Bug #1) for A/B comparison only; hidden behind debug flag |

All values are starting points; Phase 2 tunes them against reference screenshots and records the final numbers here. Hemispheric `specular` stays black.

Shadows: one `ShadowGenerator` on the directional light. Desktop 2048 PCF medium; mobile 1024 or off (quality profile §2.6).

### 2.3 Image processing

- Use the scene's `imageProcessingConfiguration` (or a `DefaultRenderingPipeline` only when a post effect is enabled).
- Exposed parameters: `exposure` (0.3–2.0, default 1.0), `contrast` (0.5–2.0, default 1.0), `toneMapping` ∈ {`none`, `khr-pbr-neutral`, `aces`} (default `khr-pbr-neutral`, to be confirmed in Phase 2 A/B), optional vignette (default off).
- No chromatic aberration by default. FXAA on mobile instead of MSAA.

Note: tone mapping cannot recover shading clamped inside the material (audit §2.4a); it only tames additive sphere highlights and bright UI backgrounds. The light rig and the Material Normalizer are the real fix.

### 2.4 Material Normalizer

A pure module (`src/rendering/materialNormalizer.ts`) applied to every `MmdStandardMaterial` of a model right after load, driven by global settings + per-model overrides from `models.json` (`render` block, §3).

| Setting | Effect (babylon-mmd API) | Default |
|---|---|---|
| `diffuseScale` (0.3–1.2) | Multiplies PMX `diffuseColor` **and** `ambientColor` together. Needed because the shader uses `clamp(diffuse + ambient, 0, 1)`: with the common PMX values diffuse 1.0 + ambient 0.5 the factor stays 1.0 unless both are scaled (≤ 0.67 brings it below 1) | 1.0 |
| `ambientScale` (0–1) | Scales `ambientColor` only; at 0 behaves like `applyAmbientColorToDiffuse = false`. Only has a visible effect when PMX diffuse < 1 | 1.0 |
| `sphereAddStrength` (0–1) | Weight of additive sphere maps via `sphereTextureMultiplicativeColor` (alpha) | 1.0 |
| `toon` (`on`/`off`) | Keeps or removes toon textures (`toonTexture = null`) | `on` |
| `outline` (`on`/`off`) + `outlineScale` | `renderOutline`, `outlineWidth × scale` | on, 1.0 |
| `alphaMode` (`auto`/`opaque`/`blend`/`test`) | `auto` keeps babylon-mmd's alpha evaluation; others force per model | `auto` |

Rules:

- **Never** force `hasAlpha = true` / `useAlphaFromDiffuseTexture = true` / `ALPHATESTANDBLEND` on every material (upstream `sceneBuilder.materials.ts`, audit §2.6).
- **Never** call `scene.freezeMaterials()` / set `blockMaterialDirtyMechanism = true` globally. If a performance freeze is added later it must be scoped to a model's own materials and undone before any material/texture change (audit §3.4).
- Normalizer must be re-appliable at runtime (panel changes) without reloading the model.

### 2.5 Texture & load error reporting (fixes the invisibility of Bug #2)

- `src/loaders/textureDiagnostics.ts` records, per loaded model: every diffuse/sphere/toon texture that failed (URL as requested, HTTP status if known, material name).
- Implementation approach (verify against babylon-mmd 1.3 in Phase 2): subclass `MmdStandardMaterialBuilder` and wrap `loadDiffuseTexture` / `loadSphereTexture` / `loadToonTexture`; after each call, if the PMX declared a texture but the material has none, record it. Fallback approach: compare the model's material metadata (`preserveSerializationData`) against the resulting materials.
- UI: a warning badge on the model name (`3 textures missing`) opening a list of paths + a one-line hint (“paths are case-sensitive on web hosts — check folder/file case”).
- Debug mode (`?debug=1` or panel toggle): materials with a missing diffuse texture get a magenta/checker fallback so they can't be mistaken for overexposure.
- Model / motion / audio load failures show a toast with the URL and a Retry action; nothing fails silently (upstream `safeLoadBvmd` swallowed errors).

### 2.6 Quality profiles (mobile performance)

| Setting | `mobile` | `desktop` |
|---|---|---|
| Hardware scaling | render at ≤ 1.5× CSS pixels (`setHardwareScalingLevel(devicePixelRatio / 1.5)` when DPR > 1.5) | native DPR up to 2× |
| Anti-aliasing | FXAA | MSAA ×4 |
| Shadows | 1024 or off | 2048 |
| Post effects | none | optional |
| Physics | off by default | off by default (toggle) |
| Max texture size | cap at 2048 (`engine.getCaps().maxTextureSize` respected; downscale option) | native |

Profile chosen from `matchMedia('(pointer: coarse)')` + viewport width, overridable in settings, persisted in `localStorage`.

### 2.7 Playback

- Motion: `.vmd` and `.bvmd` (model motion + optional camera motion).
- Audio: `.mp3` / `.wav` / `.ogg` via babylon-mmd `StreamAudioPlayer`, `preservesPitch = true`, default volume 0.5, starts muted until a user gesture (mobile autoplay rules).
- Controls: play/pause, seek bar, time, speed (0.5–1.5), volume/mute, loop, camera-motion on/off.
- Default motion is **deterministic** (first entry or none) — no random track on load (upstream did random, which made bugs non-reproducible).

## 3. `public/models.json` schema

The manifest contains **URLs and metadata only**. It ships with an example entry pointing to a placeholder host; the owner configures real hosts they have the right to use.

```jsonc
{
  "$schema": "./models.schema.json",
  "version": 1,
  "assetBaseUrl": "https://assets.example.com/mmd/",   // relative URLs below resolve against this
  "defaults": {
    "lightingPreset": "mmd-balanced",
    "toneMapping": "khr-pbr-neutral",
    "exposure": 1.0,
    "contrast": 1.0
  },
  "groups": [
    { "id": "wuwa", "name": "Wuthering Waves" }
  ],
  "characters": [
    {
      "id": "lucielle",                          // required, unique, kebab-case, stable (used in URLs)
      "name": "Lucielle",                        // required, display name
      "aliases": ["luxier"],                     // optional, extra search terms
      "group": "wuwa",                           // optional, must match groups[].id
      "tags": ["spectro", "pistols", "5-star"],  // optional, free-form filters
      "thumbnail": "ww/WuWa/Lucielle.png",       // optional, URL or relative
      "model": {
        "url": "ww/chars/Lucielle/Lucielle.pmx", // required, .pmx | .pmd | .bpmx
        "format": "pmx"                          // optional, inferred from extension
      },
      "load": {                                  // optional — replaces upstream "exception": true
        "buildSkeleton": true,
        "buildMorph": true
      },
      "render": {                                // optional per-model overrides (§2.2–2.4)
        "lightingPreset": "mmd-depth",
        "exposure": 0.95,
        "diffuseScale": 1.0,
        "ambientScale": 0.8,
        "sphereAddStrength": 0.6,
        "toon": "on",
        "outline": "on",
        "outlineScale": 1.0,
        "alphaMode": "auto"
      },
      "skins": [                                 // optional alternates; same shape as model+render
        {
          "id": "swimsuit",
          "name": "Swimsuit",
          "model": { "url": "…/Mint_swimsuit/Mint.pmx" },
          "render": { "exposure": 0.9 }
        }
      ],
      "credits": {                               // required for every listed model
        "modelAuthor": "…",
        "source": "https://…",                   // where the model was obtained
        "terms": "…"                             // licence / usage terms summary
      },
      "enabled": true,                           // optional, default true; false hides without deleting
      "notes": "Tex\\cheek_00.tga 404 upstream"  // optional, free text for maintainers
    }
  ],
  "motions": [
    {
      "id": "sample-dance",
      "name": "Sample Dance",
      "model": "motions/sample/motion.vmd",       // required, .vmd | .bvmd
      "camera": "motions/sample/camera.vmd",      // optional
      "audio": "motions/sample/music.mp3",        // optional
      "audioOffsetFrames": 0,                     // optional
      "credits": { "motionAuthor": "…", "cameraAuthor": "…", "music": "…", "terms": "…" }
    }
  ]
}
```

Validation rules (runtime + `npm run validate:models`):

- `version` must be `1`. Unknown top-level keys → warning, not error.
- `id`s unique within `characters`, within each `skins` list, and within `motions`; pattern `^[a-z0-9]+(-[a-z0-9]+)*$`.
- `group` must reference an existing `groups[].id`.
- URLs: absolute `https://` or relative (resolved with `new URL(rel, assetBaseUrl)`); `http://` only allowed for `localhost`.
- Numeric overrides clamped to the ranges in §2.3–2.4; out-of-range → warning + clamp.
- An invalid entry is skipped with a visible warning; an invalid file shows a full-screen readable error with the first problems listed (never a blank page).
- `public/models.schema.json` (JSON Schema draft 2020-12) mirrors these rules for editor autocompletion.

## 4. UI — mobile-first

Layout principles: canvas is full-viewport; UI floats over the edges; the character's central area stays clear at all times.

| Element | Mobile (portrait, < 768 px) | Desktop |
|---|---|---|
| Top bar | Model name + texture-warning badge (left), icon buttons (right): search, lighting, more | Same, wider |
| Character picker | **Bottom sheet**, max 60 % height, drag to dismiss, search field on top, grid of thumbnails (lazy `loading="lazy"`), group/tag filter chips | Left side panel (320 px), collapsible |
| Lighting & Shader panel | Bottom sheet (same component), tabs: Light / Image / Material / Outline | Right side panel |
| Playback bar | Bottom, compact (play, seek, time, more); auto-fades while playing | Bottom |
| Hide UI | One tap on the “eye” button hides everything except a small restore button (also `H` key); double-tap on empty canvas toggles | `H` key + button |
| Reset camera | Button (`⟲`) + `R` key; restores orbit camera to the model's framed default (based on model bounding box, not hard-coded height) | Same |
| Toasts | Top-center, non-blocking, auto-dismiss (errors persist until dismissed) | Same |

Requirements:

- Search: fuzzy, case/diacritic-insensitive, over `name`, `aliases`, `tags`, `group` name; results update as you type (debounced 100 ms); empty state text.
- Touch targets ≥ 44 × 44 px; safe-area insets respected (`env(safe-area-inset-*)`); no hover-only interactions.
- Gestures on canvas: one-finger orbit, two-finger pinch zoom + pan; UI sheets must not leak touch events to the canvas.
- Deep link: `#/c/<id>[/s/<skinId>]` loads that character; unknown id → picker opens with a toast.
- Accessibility: all buttons have `aria-label`; panels are focus-trapped when modal; `prefers-reduced-motion` disables UI animations; `prefers-color-scheme` picks the initial theme.
- Loading: progress bar with stage label (model → textures → motion → audio); cancellable when switching characters.

## 5. Lighting & Shader Control Panel

Live controls (apply immediately, no reload). Each control shows its current value and a per-control reset.

| Tab | Controls |
|---|---|
| Light | Preset select; hemispheric intensity (0–1.5) + ground colour; directional intensity (0–1.5), azimuth/elevation sliders; shadows on/off |
| Image | Exposure; contrast; tone mapping select; vignette on/off |
| Material | Diffuse scale; ambient scale; sphere-add strength; toon on/off; alpha mode; “show missing textures” (debug fallback) |
| Outline | On/off; width scale (0–3); colour override (optional) |

Actions: **Reset to model defaults**, **Reset to global defaults**, **Copy as JSON** (produces the `render` block for `models.json`, so tuning a character in the browser can be pasted straight into the manifest), **A/B legacy** toggle in debug mode.

Persistence: current global settings in `localStorage`; per-model tweaks are *not* persisted automatically (copy-as-JSON is the supported path) to keep the manifest the source of truth.

## 6. Local model & motion loader

Everything stays in the browser (object URLs / `File` objects); nothing is uploaded.

| Input | How | Notes |
|---|---|---|
| `.bpmx` (single file) | Drag & drop onto canvas, or “Open file…” | Self-contained; easiest path on mobile |
| `.pmx` / `.pmd` + textures | “Open folder…” (`<input type="file" webkitdirectory>`), or drag & drop a folder (`DataTransferItem.webkitGetAsEntry()`), or select multiple files | Pass `File[]` with `webkitRelativePath` to babylon-mmd's `referenceFiles`; if several `.pmx` are present, ask which one |
| `.vmd` / `.bvmd` | Drop / “Open motion…” | Model motion vs. camera motion detected from content (camera tracks present) with manual override |
| `.mp3` / `.wav` / `.ogg` | Drop / “Open audio…” | Attached to the current motion |
| `.zip` | Not in scope for Phase 4 (possible later) | — |

Behaviour:

- Local-folder resolution in babylon-mmd is case-insensitive (audit §1.2); still run texture diagnostics and report missing files.
- Mobile: iOS Safari has no folder picker → document that `.bpmx` (or multi-select of files in one folder) is the supported mobile path.
- Local models appear in the picker under a “Local (this session)” group and disappear on reload; object URLs revoked when the model is disposed.
- A “Convert to BPMX” helper is out of scope (users can use babylon-mmd's official converter).

## 7. Deployment — GitHub Pages via GitHub Actions

- Workflow `.github/workflows/deploy.yml`: on push to `main` (and manual `workflow_dispatch`): `npm ci` → `npm run typecheck` → `npm run build` → `actions/upload-pages-artifact` (path `dist`) → `actions/deploy-pages`. Permissions: `pages: write`, `id-token: write`, `contents: read`. Concurrency group `pages`, cancel-in-progress.
- A separate CI workflow runs the verification gate (§8) on pull requests.
- Vite `base: './'` so the site works at `https://<user>.github.io/<Repo-Name>/` regardless of repo-name case.
- Repository setting required once (owner): *Settings → Pages → Source: GitHub Actions*.
- `dist/` is never committed; no build output on `main`.

## 8. Quality gates & verification

| Gate | Command | When |
|---|---|---|
| Type check | `npm run typecheck` (`tsc --noEmit`) | Every commit with code (Phase 2+) |
| Build | `npm run build` | Every commit with code |
| Lint | `npm run lint` (ESLint flat config + `typescript-eslint`) | Every commit with code (added in Phase 2) |
| Manifest | `npm run validate:models` | Every change to `public/models.json` |
| Asset audit | `npm run audit:assets -- <characterId>` (parses PMX texture table, HEAD-checks exact URLs, reports case mismatches) | Before adding/updating a character (Phase 3) |
| Visual check | Playwright script renders the test scene in headless Chromium and saves screenshots for upstream-legacy vs. default rig | Rendering changes (Phase 2+) |
| Forbidden files | `git status` / `git diff --cached --name-only` shows no asset extensions (see `.gitignore`) | Every commit |

Test assets: no copyrighted model is committed. Visual checks use either a procedurally generated test mesh with an `MmdStandardMaterial`, or an owner-provided model placed in git-ignored `local-assets/`.

## 9. Credits & licensing

- Code: MIT (see `LICENSE`), with attribution to `Phoshco/model-viewer` (MIT, © 2024 Phoshco) whose design this project studies and partly adapts.
- Libraries: Babylon.js (Apache-2.0), babylon-mmd (MIT, © noname0310), Tailwind CSS (MIT), Vite (MIT).
- Models/motions/audio: **not part of this repository**; each manifest entry must carry `credits` and the owner is responsible for having the right to use the configured hosts.

## 10. Open questions (owner decision needed)

1. **Asset host:** which URLs should `public/models.json` point to? Options: (a) a host/repo the owner controls and has rights for, (b) Phoshco's public Pages hosts (technically works — CORS `*` — but uses a third party's bandwidth and redistribution terms; needs explicit owner decision), (c) local-only (ship an empty manifest; users load their own files).
2. **Game grouping & filters:** keep upstream-style game tabs and element/weapon filters, or generic `group` + `tags` only (current spec)?
3. **Physics in Phase 4 or later?** It adds WASM weight; spec currently makes it optional and lazy.
