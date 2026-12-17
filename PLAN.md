# PLAN — Phased delivery

> Source of truth for *what is done and what is next*. Every agent updates this file (and
> [`HANDOFF.md`](HANDOFF.md)) at the end of every task — see `AGENTS.md §6`.
> Legend: `[x]` done · `[ ]` todo · `[~]` in progress · `[-]` dropped (say why).
> A phase is closed only when the owner confirms it.

## Phase 1 — Setup, upstream audit & agent documentation ✅ (awaiting owner review)

- [x] Repository on `main` with `origin` → `https://github.com/kantrisontikun-coder/Model-3d-viewer`
- [x] `.gitignore` (upstream clone, `node_modules/`, `dist/`, `.env*`, OS/editor junk, **copyrighted asset extensions**)
- [x] Upstream cloned to `.tmp-upstream/` for study only (ignored, not tracked)
- [x] Asset source analysis (URLs, hosts, CORS, case sensitivity, limits)
- [x] Bug #1 (Mint overexposure) root-caused — light sum > 1 clamped in babylon-mmd shader
- [x] Bug #2 (Lucielle white) root-caused — 25/25 texture 404s (case-sensitive path + stale Pages deploy)
- [x] Architecture & stack recommendation, module layout
- [x] `docs/UPSTREAM_AUDIT.md`
- [x] `SPEC.md`
- [x] `PLAN.md` (this file)
- [x] `AGENTS.md` (single source of truth for agent rules) + `CLAUDE.md` pointer
- [x] `HANDOFF.md`
- [x] `LICENSE` (MIT + upstream credit) and `README.md`
- [x] Commit `docs: initialize project spec, upstream audit, and agent guidelines` pushed to `origin/main`
- [ ] Owner review & answers to `SPEC.md §10` open questions

## Phase 2 — Core viewer & rendering fix

Goal: a deployable viewer that loads one model from `models.json` with correct lighting and visible texture errors.

- [ ] Scaffold: Vite 8 + TypeScript strict + Tailwind v4; `package.json` scripts `dev`, `build`, `preview`, `typecheck`, `lint`, `validate:models`
- [ ] Pin `@babylonjs/*` (one exact version) + `babylon-mmd@1.3.0`; verify peer compatibility; record versions in `HANDOFF.md`
- [ ] Folder skeleton per `AGENTS.md §2` (`src/app`, `scene`, `loaders`, `rendering`, `physics`, `ui`, `shared`)
- [ ] `scene/`: engine (context-loss handling), scene, orbit camera with bounding-box framing + reset, background, quality profiles (`SPEC §2.6`)
- [ ] `rendering/lighting.ts`: presets `mmd-balanced`, `mmd-depth`, `studio-soft`, `upstream-legacy` (`SPEC §2.2`)
- [ ] `rendering/imageProcessing.ts`: exposure, contrast, tone mapping (`SPEC §2.3`)
- [ ] `rendering/materialNormalizer.ts` (`SPEC §2.4`) — no global forced alpha, no global material freeze
- [ ] `loaders/manifest.ts`: load + validate `public/models.json`; readable error screen; `public/models.schema.json`
- [ ] `loaders/modelLoader.ts`: remote `.pmx`/`.bpmx` via `LoadAssetContainerAsync`, progress, cancel, `load` options
- [ ] `loaders/textureDiagnostics.ts` + UI badge/list + debug fallback (`SPEC §2.5`)
- [ ] Minimal UI: model name, simple model list, reset camera, toasts
- [ ] Visual verification: Playwright screenshots, `upstream-legacy` vs `mmd-balanced` on a test material (procedural or owner-provided local model); confirm Bug #1 analysis and record final preset numbers in `SPEC §2.2`
- [ ] Verify Bug #2 handling: a manifest entry with a deliberately wrong texture path shows the warning badge
- [ ] `.github/workflows/ci.yml` (typecheck + lint + build on PR) and `deploy.yml` (Pages) — `SPEC §7`
- [ ] Owner enables Pages → GitHub Actions; first deploy URL recorded in `README.md`

## Phase 3 — Mobile-first UI, playback & control panel

- [ ] Bottom-sheet / side-panel component (drag to dismiss, focus trap, safe areas)
- [ ] Character picker: grid, lazy thumbnails, fuzzy search (name/aliases/tags/group), filter chips, skins
- [ ] Hash routing `#/c/<id>[/s/<skinId>]`
- [ ] Hide-UI mode (button, `H`, double-tap), reset camera (`R`)
- [ ] Lighting & Shader panel with all controls of `SPEC §5`, reset buttons, **Copy as JSON**
- [ ] Motion + camera motion + audio playback (`SPEC §2.7`) with playback bar
- [ ] `scripts/validate-models` (CLI) and `scripts/audit-textures` (PMX texture table → HEAD check, case-mismatch report)
- [ ] Mobile QA pass: Android Chrome + iOS Safari (real devices or emulation), 60-second soak without context loss on a 2048²-texture model
- [ ] Accessibility pass (labels, focus, reduced motion, contrast)

## Phase 4 — Local loader, physics, deploy hardening

- [ ] Drag & drop + file picker: `.bpmx`; folder `.pmx` + textures (`webkitdirectory` + drop entries); `.vmd`/`.bvmd`; `.mp3`/`.wav`/`.ogg` (`SPEC §6`)
- [ ] “Local (this session)” group, object URL cleanup
- [ ] Physics toggle: lazy WASM init, rebuild model runtime safely, mobile default off
- [ ] Performance budget check (first load JS size, FPS on mid-range phone) and fixes
- [ ] README user guide (how to add a character, how to load local files) + screenshots without copyrighted models (or with owner-approved ones)
- [ ] Final docs sync: `SPEC.md`, `AGENTS.md`, `HANDOFF.md`

## Backlog (unscheduled)

- [ ] Interactive joint posing (reference: upstream `PoseController`, `sceneBuilder.ts:530-810`)
- [ ] Two characters side by side
- [ ] Video/PV background synced to motion
- [ ] Reference-sheet / screenshot export
- [ ] `.zip` model import
- [ ] PWA / offline cache of user-chosen models
