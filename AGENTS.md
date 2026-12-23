# AGENTS.md — Operating manual for every AI agent

> **This file is the single source of truth for how to work in this repository.**
> It applies equally to Claude Code, Google Antigravity, Codex, Cursor, Copilot agents and humans.
> Tool-specific files (`CLAUDE.md`, `GEMINI.md`, `.cursorrules`, …) must only point here — never
> duplicate or override these rules. If a rule here conflicts with a direct instruction from the
> repository owner, follow the owner and propose an update to this file.

## 0. Start-of-task checklist

1. Read, in order: `HANDOFF.md` (current state) → `PLAN.md` (what's next) → the relevant part of `SPEC.md` (especially **§11 Owner decisions**) → this file.
2. Confirm which **phase** you are in. Do not start work from a later phase unless the owner asked.
3. Run `git status` and make sure the working tree is clean before you start.
4. If the task touches rendering or asset loading, also read `docs/UPSTREAM_AUDIT.md §2–3`.
5. Never re-add features the owner removed (dance/music/playback, physics, second character, ☕ button — `SPEC.md §0`) unless the owner asks. The only analytics allowed is the optional GoatCounter counter (D26, ADR 0003).

## 1. Project at a glance

- What: a static, mobile-friendly web viewer for MMD models that **keeps the 3D look of [`Phoshco/model-viewer`](https://github.com/Phoshco/model-viewer)** (from Phase 5 with our own “Dark Glass Studio” UI, `SPEC.md §12`) with a clean modular codebase, visible error reporting, per-character fixes, posing and reference sheets.
- Stack: Vite + TypeScript (strict) + Tailwind CSS v4 + Babylon.js 8.45.3 (core, materials, loaders for VRM) + babylon-mmd 1.1.0 (exact pins; why: `docs/adr/0001-pin-babylon-8-45-3.md`). `SPEC.md §1`.
- Data: character lists, models, textures, portraits, UI art and backgrounds are **read live from `https://phoshco.github.io/`** (owner decision D4). This repo only stores **`public/overrides.json`** — small per-character fixes. `SPEC.md §2`.
- Look: **classic (upstream) lighting is the default**; other presets are opt-in per character or via the light panel. `SPEC.md §3.2`.
- UI language: **English only**. Owner communication: Thai (see §8).
- Deploy: GitHub Pages via GitHub Actions; `dist/` is never committed. `SPEC.md §9`.
- `.tmp-upstream/` (git-ignored) is a read-only clone of the original for reference.

## 2. Architecture rules

### 2.1 Folder responsibilities

| Folder | Owns | Must NOT |
|---|---|---|
| `src/main.ts` | Bootstrap only: create engine, app, UI; global error handlers | Contain logic beyond wiring |
| `src/app/` | Composition root, typed store, actions, hash router, device settings (`localStorage`/IndexedDB), the settings chain classic → override → device, the private library (`modelLibrary`, `libraryImporter`) | Import Babylon classes directly |
| `src/scene/` | Engine & scene lifecycle, orbit camera + double-tap reset, background layer, stage sphere, particles, ground/shadows, quality/FPS scaling, context-loss handling, `sideEffects.ts` (all side-effect imports) | Fetch lists, touch DOM UI, decide material look |
| `src/loaders/` | Upstream list fetching + validation, `overrides.json` loading/merging, model loading (URL, `.bpmx`, `.zip`, folder), the private library's GitHub client and import scan (`SPEC.md §13`), `textureRewrite`, texture diagnostics, cancellation | Render UI, decide lighting |
| `src/rendering/` | Light presets, post-process pipeline, Material Normalizer (incl. `alphaMode: classic`), outline settings | Load files, know the JSON shapes (receives typed settings) |
| `src/features/pose/` | Port of upstream `PoseController` (handles, gizmo, local-space rotation, reset); `posableBones.ts` (bone list, no Babylon) | Be imported by `rendering/` or `loaders/` |
| `src/features/referenceSheet/` | Capture poses/layouts (Design Sheet, 4/8/16 views) and compose one PNG (save/share lives in `app/referenceSheets.ts`) | Touch the live camera (use a temporary camera) |
| `src/ui/` | DOM components, Tailwind classes, design tokens (`ui/theme.css`). Phase 5 layout: `kit/` (DOM + icon helpers, glass building blocks), `hud/`, `catalog/`, `inspector/`, `camera/`, `overlay/` | Import `@babylonjs/*` or `babylon-mmd`; mutate scene objects; import anything outside `ui/`, `app/` (types/actions/state) and `shared/` |
| `src/shared/` | Types, error classes, logger, slug/fuzzy helpers, pure utils | Import from any other `src/` folder |
| `public/` | `overrides.json`, `overrides.schema.json`, our own SVG icons/fonts | Contain any model, texture, portrait, game art, motion or audio |
| `scripts/` | Node CLIs (`validate-overrides`, `audit-assets`, Playwright scripts); `scripts/lib/` = test stand-ins (fake GitHub, original box-figure models) | Be bundled into the app |
| `tests/` | Unit tests for code without DOM or 3D (`npm test`, Node's own runner, no extra package) | Need the network or a real model |
| `docs/` | Audit, ADRs (`docs/adr/NNNN-title.md`), guides | Contain screenshots of characters unless the owner approved that file |

### 2.2 Dependency direction

```
ui  ──►  app  ──►  features/*  ──►  scene | loaders | rendering  ──►  shared
```

- Arrows mean “may import”. `scene`, `loaders`, `rendering` do not import each other; `app/` (or a feature) coordinates them.
- Lower layers report upward via typed events/observables or returned promises — never by importing UI.

### 2.3 Code rules

- TypeScript `strict`; no `any` without a `// reason:` comment; no `@ts-ignore` (use `@ts-expect-error` with a reason).
- Import Babylon via deep ES module paths (`@babylonjs/core/…`); register side-effect imports only in `src/scene/sideEffects.ts`.
- When porting upstream code, keep its numeric values (they define the look the owner wants) and cite the source line in a comment, e.g. `// upstream sceneBuilder.ts:246-252`.
- Every async load is cancellable and disposes what it created on cancel/failure (fast character switching must not leak meshes or textures).
- No silent failures: every caught error is rethrown, shown to the user (toast/warning chip), or logged with a reason why it is safe to ignore.
- Material alpha/lighting behaviour is changed **only** through `rendering/` settings driven by the settings chain — never ad hoc in loaders or UI.
- No global `scene.freezeMaterials()` / `blockMaterialDirtyMechanism = true` (audit §3.4).
- No client-side guessing of texture paths (case variations, retries). Use explicit `textureRewrite` rules in `overrides.json`.
- Files ≤ ~300 lines; split by responsibility before that. (The upstream monolith was 2,151 lines.)
- Every snapshot (outfit pictures, reference sheet) goes through `ViewerScene.withPlainCapture`: it removes the background image/particles and runs one capture at a time (Babylon's render-target screenshot renders the normal scene, and two at once would fight over it).
- Big optional features are loaded with `import()` from `app/` on first use (pose controller, reference sheet, zip reading, VRM/glTF loader — `loaders/vrm.ts`) so the start-up download stays small. Data the UI needs from them lives in `shared/` (`sheetModes.ts`, `gameFilters.ts`) or a Babylon-free file (`features/pose/posableBones.ts`).
- Comments explain *why*; link the audit/spec section for non-obvious rendering decisions.
- Network access only to `phoshco.github.io` (and other hosts the owner approves) and user-chosen local files. No analytics except the optional GoatCounter counter (`gc.zgo.at` + `<code>.goatcounter.com`, only when `VITE_GOATCOUNTER_URL` is set; ADR 0003). `api.github.com` only for the private library, only after the owner connected a key, only from `loaders/githubLibrary.ts` (ADR 0005).
- All user-facing text is English.

### 2.4 Decisions

New dependency, stack change, or change to a `SPEC.md` invariant/owner decision → ask the owner first, then write a short ADR in `docs/adr/` and update `SPEC.md` in the same commit.

## 3. Copyright & forbidden files (hard rules)

1. **Never commit** 3D models, textures, portraits, game art/icons, backgrounds, stage files, motions, poses, camera data, music, voice, video or archives of them. Extensions blocked by `.gitignore` include `.pmx .pmd .bpmx .x .vmd .bvmd .vpd .mp3 .wav .ogg .flac .m4a .aac .mp4 .webm .mov .tga .dds .spa .sph .psd .zip .7z .rar` — never `git add -f` them. PNG/JPG/GIF are not blocked by extension, so check them manually.
2. Upstream assets are **referenced by URL at runtime only** (owner decision D4). Never download them into `public/`, `src/` or anywhere tracked. Never copy files from `.tmp-upstream/docs/res/`.
3. Local test files go in `local-assets/` (git-ignored), including Playwright screenshots and the local-model test files (`local-assets/test-models/`, `local-assets/test-zips/`). Describe them in `HANDOFF.md`, never commit them.
4. `public/overrides.json` contains paths, numbers and short notes only.
5. Hosts: `phoshco.github.io` is approved; `gc.zgo.at` / `*.goatcounter.com` only for the optional visit counter (ADR 0003); `api.github.com` only for the owner's private library (ADR 0005). Any other asset host needs explicit owner approval.
6. Keep the MIT licence text, the upstream attribution in `LICENSE`/`README.md`, and the in-app credit text (`SPEC.md §4.6`).
7. Never commit secrets (`.env*`, tokens, keys). The owner's library key lives in their browser only: never ask for it in chat, never log it, never put it in a link.
8. The library repositories (`model-library-*`) must stay **private**: the models' terms forbid passing them on. Never make them public, never copy files from them into this repository.

Before every commit: `git diff --cached --name-only` and check the list against rule 1.

## 4. SOP — Characters

New upstream characters and skins **appear automatically** (lists are read live). Agents only act when a character is broken or needs tuning.

### 4.1 Fix or tune a character (overrides only, no code change)

1. Identify the model **directory** exactly as in the upstream list (e.g. `ww/chars/Lucielle`, `nte/chars/Mint/Mint_swimsuit`). Each skin has its own directory.
2. Classify the problem with §5 (missing textures vs. lighting vs. alpha).
3. Missing textures: run `NODE_USE_ENV_PROXY=1 npm run audit:assets -- <directory>` (add `--no-overrides` to see the raw upstream state). It HEAD-checks every texture and suggests `textureRewrite` rules by trying other upper/lower-case spellings. Review the suggestion, add it, and re-run until it prints “all textures reachable”.
4. Lighting/material: open the character, adjust the 💡 panel, press **Copy fix as JSON**, paste into `models["<directory>"].render`. Change only what is needed; `classic` stays the default for everyone else.
5. Optional: `skinName` for a nicer outfit label, `characters["<game>/<name>"].aliases` for search terms, `hidden` for entries broken beyond repair.
6. Always add a `note` saying why the override exists (and when it can be removed).
7. Run `npm run validate:overrides` (and `--online`).
8. Check desktop + phone emulation: no warning chip, no console errors, look approved by owner if it is a visible change (show screenshots, don't commit them).
9. Commit only `public/overrides.json` (+ docs): `fix(overrides): <character> <what>`. Update `PLAN.md`/`HANDOFF.md`.

### 4.2 When upstream fixes its own files

Periodically (or when an override's note says so) run `npm run audit:assets -- <directory>` **without** the override. If upstream now serves the files correctly, delete the override and commit `chore(overrides): remove <character> workaround (fixed upstream)`.

### 4.3 Adding a character that upstream does not have

Games upstream does not have (HI3, Ananta) go into the owner's private library (`SPEC.md §13`): the owner adds the files on the site, agents do not. A new library game = a private repository created with the owner's OK, an entry in `shared/librarySetup.ts`, `GAME_IDS`, labels, and names in `shared/libraryNames.ts`. Anything meant for all visitors still needs an approved host (`extraEntries` is reserved).

## 5. SOP — Debug “model is all white” or “too bright / washed out”

Classify first; the fixes differ.

### 5.1 Triage

| Observation | Likely class | Go to |
|---|---|---|
| Whole body white, outlines visible, warning chip shows many missing textures | **Missing textures** (Lucielle class) | 5.2 |
| Some parts coloured (hair/eyes), skin/clothes flat and glaring, no shadows | **Lighting clamp** (Mint class) | 5.3 |
| Only a few parts white | Some textures missing, or alpha problem | 5.2 then 5.4 |
| Model see-through / ghostly against background | Alpha problem | 5.4 |
| Invisible / black / shader errors in console | Version problem | 5.5 |
| Fine on desktop, breaks on phone after a while | GPU memory / context loss | 5.6 |

### 5.2 Missing textures

1. Read the warning chip list (or console `Failed to load diffuse texture: <url>`).
2. `curl -sI "<exact url>"` → 404? Compare the **case** of every folder/file with what the host serves (try the upper-case/lower-case variant by hand to find the real path).
3. Check whether the host is serving the latest upstream commit (`last-modified` vs. the asset repo's latest commit) — GitHub Pages deploys can fail or lag (Lucielle: repo fixed, live site stale).
4. Check for spaces, `#`, `%` in file names.
5. Fix with a `textureRewrite` rule (§4.1). Never add client-side guessing.
6. Local-folder/zip loads are case-insensitive in babylon-mmd, so a model can work locally and still 404 on the web.

### 5.3 Lighting clamp / overexposure

1. In the 💡 panel, compare `classic` with `depth` / `depth-strong`. If shading appears when total light drops to ~1.0, it is the in-shader clamp (audit §2.3).
2. Inspect the model's materials if needed (diffuse/ambient values, toon index — shared toon01/05 are nearly white, additive sphere maps, **specular colour/power** — a white specular with power ≈ 1 washes the whole body to white, e.g. Mint swimsuit).
3. Fix **per model** via `render` in this order: `specularScale` (only if specular is non-black) → `toon: false` (near-white shared ramps) → `diffuseScale` → `sphereAddStrength` → `exposure`. Compare rendered skin brightness with a few normal characters (Lucielle, Furina, Ellen ≈ median luminance 210–218). Do **not** change the global `classic` default (owner decision D6).
4. Tone mapping alone will not restore shading lost in the shader.

### 5.4 Alpha problems

Set `render.alphaMode` for that model (`auto`, `opaque`, …). The global default stays `classic` (upstream behaviour).

### 5.5 Version problems

All `@babylonjs/*` must share one exact version satisfying babylon-mmd's peer range: `npm ls @babylonjs/core babylon-mmd`.

### 5.6 Mobile GPU memory

Check texture sizes (4096² RGBA ≈ 64 MB before mipmaps), confirm automatic quality is on, confirm the context-loss toast/restore works.

### 5.7 Record the outcome

Add a line to `HANDOFF.md` (symptom → class → cause → fix). Extend this SOP if it was a new pattern.

## 6. Verification gate (must pass before every commit)

Docs-only commits: `git status` shows only intended files; no forbidden files staged (§3).

Code commits (Phase 2 onward), **all** must pass locally:

```bash
npx tsc --noEmit                 # npm run typecheck
npm run build
npm run lint
npm test                         # Node ≥ 22.18
npm run validate:overrides       # when public/overrides.json changed
# CI also runs scripts/smoke.mjs (job "smoke") on every branch push: desktop + iPhone 13 load,
# textures, drawn pixels, Info popover, og:image, page errors; and scripts/smoke-library.mjs (private
# library with a stand-in for GitHub). Read the annotations before merging. Local runs: ONLY=desktop /
# ONLY=iphone (smoke), ONLY=desktop-add etc. (library) run one part.
git diff --cached --name-only    # forbidden-file check (§3)
```

Rendering changes additionally need the visual check (`SPEC.md §9`): screenshots saved to `local-assets/screenshots/`, shown to the owner, not committed:

```bash
npm run build && npx vite preview --port 4173 &
node scripts/screenshot.mjs http://localhost:4173/ hutao=#/hutao lucielle=#/lucielle
# options: DPR=2, DEVICE="iPhone 13", TWEAKS='{"lightPreset":"depth"}'
```

The script prints WebGL warnings from the page; any `GL_INVALID_OPERATION` means something is not drawing. Behind an HTTP proxy, prefix Node scripts that fetch upstream with `NODE_USE_ENV_PROXY=1`.

Never skip or weaken checks (no `@ts-nocheck`, no lowering `strict`, no deleting tests). If you cannot make a gate pass, stop, leave the work uncommitted (or on a WIP branch) and explain in `HANDOFF.md`.

**After every task (mandatory):**

1. Update `PLAN.md` checkboxes and add newly discovered tasks.
2. Update `HANDOFF.md`: date, agent, what changed, verification commands + results, open issues, the exact next step.
3. If behaviour or architecture changed, update `SPEC.md` (ADR if significant).

## 7. Git conventions

- Default branch `main`. Work on a feature branch (`feat/…`, `fix/…`, `docs/…`, or the branch your platform assigns) unless the owner asks to commit directly to `main`.
- Conventional Commits with optional scope: `feat(ui): …`, `fix(overrides): …`, `docs: …`, `ci: …`.
- One logical change per commit; `PLAN.md`/`HANDOFF.md` updates go in the same commit as the work.
- Never force-push `main`; never rewrite published history.
- Never commit `dist/`, `node_modules/`, `.tmp-upstream/`, `local-assets/`.

## 8. Communication with the owner

- The owner is **not a developer**. Reply in Thai (or the language they used), in plain words, without jargon; explain choices with concrete effects (“Lucielle will have colour again”) rather than technical terms.
- Ask questions one decision at a time with a recommended answer; never ask the owner for facts you can look up yourself.
- Stop and ask before: adding a dependency outside `SPEC.md §1`, changing an owner decision (`SPEC.md §11`), adding an asset host, deleting files you did not create, or anything irreversible on GitHub (settings, releases, force pushes). When the owner must click something on GitHub, give click-by-click steps.
- End each session with: what changed, verification results, and the single next recommended step.
