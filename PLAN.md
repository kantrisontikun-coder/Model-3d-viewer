# PLAN — Phased delivery

> Source of truth for *what is done and what is next*. Every agent updates this file (and
> [`HANDOFF.md`](HANDOFF.md)) at the end of every task — see `AGENTS.md §6`.
> Legend: `[x]` done · `[ ]` todo · `[~]` in progress · `[-]` dropped (say why).
> A phase is closed only when the owner confirms it. Scope and decisions: `SPEC.md` (§11 = owner decisions).

## Phase 1 — Setup, upstream audit & agent documentation ✅

- [x] Repository on `main` with `origin` → `https://github.com/kantrisontikun-coder/Model-3d-viewer`
- [x] `.gitignore` (upstream clone, `node_modules/`, `dist/`, `.env*`, OS/editor junk, copyrighted asset extensions)
- [x] Upstream cloned to `.tmp-upstream/` for study only (ignored)
- [x] Asset source analysis, Bug #1 (Mint) and Bug #2 (Lucielle) root causes, architecture recommendation → `docs/UPSTREAM_AUDIT.md`
- [x] `SPEC.md`, `PLAN.md`, `AGENTS.md`, `CLAUDE.md`, `HANDOFF.md`, `README.md`, MIT `LICENSE` with upstream credit
- [x] Commit `docs: initialize project spec, upstream audit, and agent guidelines` pushed to `origin/main`
- [x] Owner decision interview (16 decisions, `SPEC.md §11`); SPEC v2.0, PLAN, AGENTS, HANDOFF updated
- [ ] Owner gives the go-ahead for Phase 2

## Phase 2 — Core viewer online (looks like the original, Lucielle & Mint fixed)

Setup
- [ ] Scaffold Vite 8 + TypeScript strict + Tailwind v4; scripts `dev`, `build`, `preview`, `typecheck`, `lint`, `validate:overrides`
- [ ] Pin `@babylonjs/*` (one exact 9.x version) + `babylon-mmd@1.3.0`; confirm peer compatibility (`npm ls`); fallback to 1.1.0 + 8.45.3 if blocked; record versions in `HANDOFF.md`
- [ ] Folder skeleton per `AGENTS.md §2`; `src/scene/sideEffects.ts` for all side-effect imports
- [ ] CI (`ci.yml`) + Pages deploy (`deploy.yml`); give the owner click-by-click steps to enable Pages; record the live URL in `README.md`

Data
- [ ] `loaders/upstreamLists.ts`: fetch 12 lists + extras in parallel, type guards, per-game failure warnings, full-screen error + Retry when all fail
- [ ] `public/overrides.json` + `overrides.schema.json` + `loaders/overrides.ts` (validation, merge with upstream entries)
- [ ] Initial overrides: Lucielle `textureRewrite` (`tex/` → `TEX/`, ignore case); Mint `render` (values from the A/B step below)

Scene & rendering (port of upstream look)
- [ ] Engine with context-loss handling; scene; orbit camera with upstream defaults
- [ ] Background layer (`hoyo.png` / `hoyo_dark.png` from upstream URL), theme toggle, cover-fit on resize
- [ ] Element stage sphere + particles (desktop only) + shadow-only ground, upstream element rules; mascot toggle
- [ ] `rendering/lighting.ts`: presets `classic` (default, exact upstream), `depth`, `depth-strong`
- [ ] `rendering/postProcess.ts`: upstream pipeline values (HDR, MSAA/FXAA, chromatic aberration, vignette, tone mapping off) as `classic`
- [ ] `rendering/materialNormalizer.ts`: `alphaMode: classic` = upstream material callback; other modes + scales (`SPEC §3.3`)
- [ ] Settings chain on every load: classic → model override → device tweaks (`SPEC §3.2`)
- [ ] `loaders/modelLoader.ts`: upstream URL building, `exception` → no skeleton/morph, progress, cancel on character switch, upstream-style loading screen (GIFs from upstream URLs)
- [ ] `loaders/textureDiagnostics.ts` + `textureRewrite` application + warning chip + toast on load failure (`SPEC §3.5`)

UI (original layout, English)
- [ ] Top bar: ☰, ☀, name, warning chip; hint text; credit text
- [ ] Character panel: 6 game tabs, upstream filters/sort, fuzzy search, portrait grid, skin marker
- [ ] Skin strip under the name (labels per `SPEC §4.3`, portrait placeholder icons for now)
- [ ] Default character Hu Tao

Verification
- [ ] Lucielle renders with colour (all textures 200 via rewrite) — screenshot shown to owner
- [ ] Mint A/B: `classic` vs `depth` vs `depth-strong` screenshots → owner picks → value written to overrides + `SPEC §3.2`
- [ ] Spot-check 5 other characters (one per game) look identical to the original site (side-by-side screenshots)
- [ ] Phone/tablet smoke test (Playwright device emulation: iPhone, iPad, Pixel)

## Phase 3 — Light panel, camera, links, skin icons, mobile polish

- [ ] 💡 Light panel: Brightness / Depth / Outline + Advanced + Reset + Copy fix as JSON; device-only persistence (`SPEC §5`)
- [ ] Double click/tap resets camera; hint text updated
- [ ] Hash routing `#/<character>[/<skin>]` with upstream-style fuzzy slugs; hash updates on change
- [ ] Skin icons: auto snapshot on first view, stored in IndexedDB (`SPEC §4.3`)
- [ ] Automatic quality (FPS-based hardware scaling) + “High quality” switch (`SPEC §3.6`)
- [ ] `scripts/validate-overrides` (incl. `--online`) and `scripts/audit-assets` (PMX texture table → HEAD check → suggested `textureRewrite`)
- [ ] Device QA: iPhone Safari, iPad Safari, Android Chrome, desktop — 60 s soak on a heavy model without context loss
- [ ] Accessibility basics (button labels, focus order, contrast of hint/credit text)

## Phase 4 — Pose, reference sheet, local models

- [ ] 🕴 Pose mode: port upstream `PoseController` + ⟲ reset pose; touch-friendly handles; disabled without skeleton (`SPEC §6`)
- [ ] 🖼 Reference sheet: port upstream Design Sheet + 4/8/16-view modes, one labelled PNG, plain themed background, save/share on mobile (`SPEC §7`)
- [ ] 📂 Local model: `.zip` (fflate) and `.bpmx` on all devices; folder drop/picker on desktop; multi-PMX chooser; large-file guard (`SPEC §8`)
- [ ] Final device QA pass and performance check
- [ ] README user guide (no copyrighted screenshots unless owner-approved); docs sync (`SPEC`, `AGENTS`, `HANDOFF`)

## Backlog (not scheduled — owner must re-enable)

- [ ] Dance motions + music + playback bar (removed in v1, D1)
- [ ] Physics (removed in v1, D1)
- [ ] Second character side by side (removed in v1, D1)
- [ ] Video/PV background
- [ ] PWA / offline cache
