# AGENTS.md — Operating manual for every AI agent

> **This file is the single source of truth for how to work in this repository.**
> It applies equally to Claude Code, Google Antigravity, Codex, Cursor, Copilot agents and humans.
> Tool-specific files (`CLAUDE.md`, `GEMINI.md`, `.cursorrules`, …) must only point here — never
> duplicate or override these rules. If a rule here conflicts with a direct instruction from the
> repository owner, follow the owner and propose an update to this file.

## 0. Start-of-task checklist

1. Read, in order: `HANDOFF.md` (current state) → `PLAN.md` (what's next) → the relevant part of `SPEC.md` → this file.
2. Confirm which **phase** you are in. Do not start work belonging to a later phase unless the owner asked.
3. Run `git status` and make sure the working tree is clean before you start.
4. If the task touches rendering or asset loading, also read `docs/UPSTREAM_AUDIT.md §2–3`.

## 1. Project at a glance

- What: a static, mobile-first web viewer for MMD models (`.pmx`/`.pmd`/`.bpmx`) with motions (`.vmd`/`.bvmd`) and audio.
- Stack: Vite + TypeScript (strict) + Tailwind CSS v4 + Babylon.js 9 + babylon-mmd 1.3 (exact pins). See `SPEC.md §1`.
- Data: characters and motions are listed in `public/models.json` (URLs only). See `SPEC.md §3`.
- Deploy: GitHub Pages via GitHub Actions; `dist/` is never committed. See `SPEC.md §7`.
- Origin: design studied from `Phoshco/model-viewer` (MIT). Its clone in `.tmp-upstream/` is read-only reference material and is git-ignored.

## 2. Architecture rules

### 2.1 Folder responsibilities

| Folder | Owns | Must NOT |
|---|---|---|
| `src/main.ts` | Bootstrap only: create engine, app, UI; global error handlers | Contain logic beyond wiring |
| `src/app/` | Composition root, typed store (`store.ts`), actions (`actions.ts`), hash router, persisted settings | Import Babylon classes directly (go through scene/loaders/rendering APIs) |
| `src/scene/` | Engine & scene lifecycle, cameras (orbit, MMD camera, framing/reset), background, ground/shadows, quality profiles, context-loss handling | Fetch manifests, touch DOM UI, change material settings |
| `src/loaders/` | `models.json` load + validation, remote and local (File/folder) model loading, motion/audio loading, texture diagnostics, cancellation | Render UI, decide lighting/material look |
| `src/rendering/` | Light rig presets, image processing (tone mapping/exposure/contrast), Material Normalizer, outline settings | Load files, know about UI or manifest JSON shape (receive plain typed settings) |
| `src/physics/` | Lazy WASM physics init, enable/disable, runtime rebuild | Be imported eagerly by `main.ts` (must stay lazily loaded) |
| `src/ui/` | DOM components (panels, sheets, picker, playback bar, toasts), Tailwind classes, input gestures for UI | Import `@babylonjs/*` or `babylon-mmd`; mutate scene objects directly |
| `src/shared/` | Types, error classes, logger, pure helpers | Import from any other `src/` folder |
| `public/` | `models.json`, `models.schema.json`, icons/fonts we own | Contain any model/texture/motion/audio file |
| `scripts/` | Node CLIs (`validate-models`, `audit-textures`) | Be bundled into the app |
| `docs/` | Audit, ADRs (`docs/adr/NNNN-title.md`), guides | Contain screenshots of copyrighted models unless the owner approved |

### 2.2 Dependency direction

```
ui  ──►  app  ──►  scene | loaders | rendering | physics  ──►  shared
```

- Arrows mean “may import”. No reverse or sideways imports between `scene`, `loaders`, `rendering`, `physics`; coordination happens in `app/`.
- Communication from lower layers upward is via typed events/observables or returned promises — never by importing UI.

### 2.3 Code rules

- TypeScript `strict`; no `any` without a `// reason:` comment; no `@ts-ignore` (use `@ts-expect-error` with a reason).
- Import Babylon via deep ES module paths (`@babylonjs/core/…`) for tree-shaking; register side-effect imports (loaders, outline renderer, shader chunks) in one place: `src/scene/sideEffects.ts`.
- Every async load is cancellable (AbortSignal or generation counter) and disposes what it created on cancel/failure.
- No silent failures: every caught error is either rethrown, shown to the user (toast/badge), or logged with a reason why it is safe to ignore.
- No global `scene.freezeMaterials()` / `scene.blockMaterialDirtyMechanism = true` (audit §3.4). No forcing alpha flags on all materials (audit §2.6).
- No random defaults that affect what is rendered (e.g. random motion) — reproducibility first.
- Files ≤ ~300 lines; split by responsibility before that.
- Comments explain *why*; link the audit/spec section when encoding a non-obvious rendering decision.
- No analytics/telemetry/network calls other than to URLs from `models.json` or user-chosen files.

### 2.4 Decisions

Significant technical decisions (new dependency, changing stack, changing a SPEC invariant) get a short ADR in `docs/adr/` and a matching `SPEC.md` update in the same commit.

## 3. Copyright & forbidden files (hard rules)

1. **Never commit** 3D models, textures belonging to models, motions, poses, camera data, music, voice, video or archives of them. This includes: `.pmx .pmd .bpmx .x .vmd .bvmd .vpd .mp3 .wav .ogg .flac .m4a .aac .mp4 .webm .mov .tga .dds .spa .sph .psd .zip .7z .rar` and any image that is a model texture or game art (portraits, logos, element icons). `.gitignore` blocks most of these — do not override it with `git add -f`.
2. Never copy files from `.tmp-upstream/docs/res/` (upstream committed third-party motions, music, a PV and stage models; they are not covered by its MIT licence).
3. Local testing assets go in `local-assets/` (git-ignored). Mention them in `HANDOFF.md` by description only.
4. `public/models.json` may contain URLs and credits only. Every entry needs a `credits` block. Do not add a third-party host to it without the owner's explicit approval (`SPEC.md §10`).
5. Screenshots of copyrighted characters must not be committed unless the owner explicitly approves that specific file.
6. Keep the MIT licence text and the upstream attribution in `LICENSE` and `README.md` intact.
7. Never commit secrets (`.env*`, tokens, keys).

Before every commit run `git diff --cached --name-only` and check the list against rule 1.

## 4. SOP — Add or update a character (no code change)

1. **Rights check.** Confirm the model's terms allow web display from the chosen host; collect author, source URL and terms for `credits`.
2. **Host the files outside this repo** (owner-controlled host or approved host). Keep the PMX and its texture folders together; prefer lower-case folder names.
3. **Audit textures** (Phase 3+): `npm run audit:assets -- <url-to-model.pmx>` — must report `0 missing`. Until the script exists, parse the PMX texture table manually and `curl -I` each URL. Remember: **web hosts are case-sensitive**, PMX paths are not.
4. **Prefer `.bpmx`** for large models (single file, faster on mobile). If textures are > 2048², provide downscaled copies for mobile.
5. **Add the entry** to `public/models.json` (`SPEC.md §3`): unique kebab-case `id`, `name`, `group`, `thumbnail`, `model.url`, `credits`, optional `aliases`/`tags`/`skins`.
   - If the model crashes on skeleton/morph build, set `"load": { "buildSkeleton": false, "buildMorph": false }` (upstream's `exception`).
6. **Validate:** `npm run validate:models`.
7. **Tune the look in the browser:** open `#/c/<id>`, adjust the Lighting & Shader panel, press **Copy as JSON**, paste into the entry's `render` block. Do not tweak global defaults for one character.
8. **Check** on desktop and mobile profile: no texture-warning badge, no console errors, shading visible.
9. **Commit** only `public/models.json` (and docs if needed): `feat(models): add <name>` / `fix(models): update <name>`. Update `PLAN.md`/`HANDOFF.md`.

## 5. SOP — Debug “model is all white” or “too bright / washed out”

Always classify the symptom first; the fixes are different.

### 5.1 Triage

| Observation | Likely class | Go to |
|---|---|---|
| Whole body white/grey, outlines visible, texture badge shows missing files | **Missing textures** (Bug #2 class) | 5.2 |
| Some parts coloured (hair/eyes), skin/clothes flat and bright, no shadows | **Lighting clamp** (Bug #1 class) | 5.3 |
| Only some parts white, others fine | Missing *some* textures, or alpha mode problem | 5.2, then 5.4 |
| Model invisible / black / magenta, console shader errors | Shader/version problem | 5.5 |
| Looks fine on desktop, white or black on phone after a while | GPU memory / context loss | 5.6 |

Toggle debug mode (`?debug=1`): missing diffuse textures render magenta/checker, so the two main classes become obvious.

### 5.2 Missing textures

1. Open the texture-warning list (or console: `Failed to load diffuse texture: <url>`).
2. `curl -sI "<exact url>"` — 404? Compare **case** of every folder and file name with the host's listing. Typical: PMX says `tex\a.png`, host has `TEX/a.png` or `Tex/…`.
3. Check whether the host is actually serving the latest commit (GitHub Pages deploys can fail or lag; compare `last-modified` with the asset repo's last commit time).
4. Check for spaces/`#`/`%` in file names (URL-encoding problems).
5. Fix at the asset host (rename files/folders or re-save the PMX with correct paths), then re-run the asset audit. The viewer cannot guess case; do not add client-side “case-guessing” retries.
6. Local-folder loads are case-insensitive in babylon-mmd — a model that works locally can still 404 on the web.

### 5.3 Lighting clamp / overexposure

1. Compare presets in the panel: `upstream-legacy` vs `mmd-balanced` vs `mmd-depth`. If shading appears when the total light drops below ~1.0, it's the clamp (audit §2.3).
2. Inspect the model's materials (debug panel or a PMX dump): diffuse/ambient values, toon texture (shared toon01/05 are almost white), additive sphere maps.
3. Fix per model via `render` overrides in this order: `lightingPreset` → `diffuseScale` → `sphereAddStrength` → `exposure`. Only change global defaults if *most* models are affected, and then update `SPEC.md §2.2` with before/after screenshots (not committed if copyrighted — describe them).
4. Tone mapping alone will not restore shading lost to the in-shader clamp.

### 5.4 Alpha problems

Semi-transparent skin/cloth against the background → the diffuse texture's alpha channel is a mask, not opacity. Set `"alphaMode": "opaque"` for that model. Never force alpha flags globally.

### 5.5 Shader / version problems

Check that all `@babylonjs/*` packages have the identical version and that it satisfies `babylon-mmd`'s peer range (`npm ls @babylonjs/core babylon-mmd`). Mixed versions were present upstream (audit §4.1).

### 5.6 Mobile GPU memory

Check texture sizes (4096² RGBA ≈ 64 MB each before mipmaps), force the `mobile` quality profile, cap texture size, prefer `.bpmx`. Confirm context-loss handling shows a toast instead of a frozen page.

### 5.7 Record the outcome

Add a short entry to `HANDOFF.md` (symptom → class → cause → fix) and, if it is a new pattern, extend this SOP.

## 6. Verification gate (must pass before every commit)

Phase 1 (docs only): `git status` clean except intended files; no forbidden files staged (§3).

Phase 2 onward, **all** of these must pass locally before committing:

```bash
npx tsc --noEmit          # or: npm run typecheck
npm run build
npm run lint              # once configured in Phase 2
npm run validate:models   # when public/models.json changed
git diff --cached --name-only   # manual forbidden-file check (§3)
```

Rendering changes additionally need the visual check from `SPEC.md §8`.

If a gate fails, fix it — do not skip, disable, or weaken checks (no `// @ts-nocheck`, no lowering `strict`, no deleting tests). If you truly cannot fix it, stop, leave the tree uncommitted or on a WIP branch, and explain in `HANDOFF.md`.

**After every task (mandatory):**

1. Update `PLAN.md` checkboxes (`[x]`/`[~]`) and add newly discovered tasks.
2. Update `HANDOFF.md`: date, agent name, what changed, verification results (commands + pass/fail), open issues, exact next step.
3. If behaviour or architecture changed, update `SPEC.md` (and add an ADR if significant).

## 7. Git conventions

- Default branch `main`. Work on a feature branch (`feat/…`, `fix/…`, `docs/…`, or the branch your platform assigns) unless the owner asks to commit directly to `main`.
- Conventional Commits: `feat:`, `fix:`, `docs:`, `refactor:`, `chore:`, `ci:`, `test:` with optional scope (`fix(rendering): …`).
- One logical change per commit; docs updates (`PLAN.md`, `HANDOFF.md`) go in the same commit as the work they describe.
- Never force-push `main`; never rewrite published history.
- Never commit `dist/`, `node_modules/`, `.tmp-upstream/`, `local-assets/`.

## 8. Communication with the owner

- The owner writes in Thai and English; reply in the language they used.
- Stop and ask before: adding a dependency outside `SPEC.md §1`, changing a SPEC invariant, adding a third-party asset host, deleting files you did not create, or anything irreversible on GitHub (repo settings, releases, force pushes).
- End each work session with: what changed, verification results, and the single next recommended step.
