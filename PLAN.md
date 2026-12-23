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
- [x] Owner gives the go-ahead for Phase 2

## Phase 2 — Core viewer online (looks like the original, Lucielle & Mint fixed) ✅

Setup
- [x] Scaffold Vite 8 + TypeScript strict + Tailwind v4; scripts `dev`, `build`, `preview`, `typecheck`, `lint`, `validate:overrides`
- [x] Pin versions — 9.15.0 + 1.3.0 broke shadow-receiving materials, so pinned the fallback 8.45.3 + 1.1.0 (`docs/adr/0001-pin-babylon-8-45-3.md`)
- [x] Folder skeleton per `AGENTS.md §2`; `src/scene/sideEffects.ts` for all side-effect imports; ESLint enforces ui/ and shared/ import rules
- [x] CI (`ci.yml`) + Pages deploy (`deploy.yml`) written
- [x] Owner enabled Pages (Settings → Pages → Source: GitHub Actions)
- [x] Owner approved merging to `main` → first deploy
- [x] Deploy live at https://kantrisontikun-coder.github.io/Model-3d-viewer/ (verified: Lucielle renders, 0 missing textures)

Data
- [x] `loaders/upstreamLists.ts`: fetch 12 lists + extras in parallel, type guards, per-game failure warnings, full-screen error + Retry when all fail
- [x] `public/overrides.json` + `overrides.schema.json` + `loaders/overrides.ts` (validation, merge with upstream entries)
- [x] Initial overrides: Lucielle `textureRewrite` (`tex/` → `TEX/`, ignore case) — 0 missing textures; Jinhsi cheek (`Tex/` → `tex/`, found by spot check)
- [x] Mint `render` override for all 3 outfits: Default `toon:false` + `diffuseScale 0.75`; Loungewear `diffuseScale 0.75`; Swimsuit `specularScale 0` + `diffuseScale 0.95` (new `specularScale` setting) — owner approved 2026-12-17

Scene & rendering (port of upstream look)
- [x] Engine with context-loss handling (toasts); scene; orbit camera with upstream defaults
- [x] Background layer (`hoyo.png` / `hoyo_dark.png` from upstream URL), theme toggle, cover-fit on resize
- [x] Element stage sphere + particles (desktop only) + shadow-only ground, upstream element rules; mascot toggle
- [x] `rendering/lighting.ts`: presets `classic` (default, exact upstream), `depth`, `depth-strong`
- [x] `rendering/postProcess.ts`: upstream pipeline values (HDR, MSAA/FXAA, chromatic aberration, vignette, tone mapping off) as `classic`
- [x] `rendering/materials.ts` (Material Normalizer): `alphaMode: classic` = upstream material callback; other modes + scales (`SPEC §3.3`)
- [x] Settings chain on every load: classic → model override → device tweaks (`SPEC §3.2`)
- [x] `loaders/modelLoader.ts`: upstream URL building, `exception` → no skeleton/morph, progress, cancel on character switch, upstream-style loading screen (GIFs from upstream URLs)
- [x] Texture diagnostics + `textureRewrite` (`loaders/viewerMaterialBuilder.ts`) + warning chip + missing-texture list + toast with Retry on load failure (`SPEC §3.5`)

UI (original layout, English)
- [x] Top bar: ☰, ☀, name, warning chip; hint text; credit text
- [x] Character panel: 6 game tabs, upstream filters/sort (76/76 filter buttons identical to upstream), fuzzy search, portrait grid, skin marker
- [x] Skin strip under the name (labels per `SPEC §4.3`; text buttons — icons come in Phase 3)
- [x] Default character Hu Tao

Verification
- [x] Lucielle renders with colour (0 missing textures via rewrite) — screenshot shown to owner
- [x] Mint: before/after sheet `local-assets/screenshots/mint_before_after.png`; skin brightness now level with Lucielle/Furina/Ellen
- [x] Mint Swimsuit missing hands fixed (MMD runtime was never attached — `viewerScene.showModel`)
- [x] Spot-check: Hu Tao side-by-side with the original site (identical); Acheron, Ellen, Jinhsi, Nanally, Paimon load without WebGL errors
- [x] Phone smoke test (iPhone 13 emulation): panel, tab, filter, search focus, character + outfit switch, links — no page errors. (iPad/Android in Phase 3 device QA)

## Phase 3 — Light panel, camera, links, skin icons, mobile polish ✅ (owner confirmed on real devices 2026-12-17)

- [x] 💡 Light panel: Brightness / Depth / Outline + Advanced (incl. `specularScale`) + Reset + Copy fix as JSON; device-only persistence; dot on the 💡 button when this device has its own settings (`SPEC §5`). “High quality” switch added with automatic quality
- [x] Double click/tap resets camera; hint text updated (done early in Phase 2)
- [x] Hash routing `#/<character>[/<skin>]` with upstream-style fuzzy slugs; hash updates on change (done early in Phase 2)
- [x] Skin icons: 128 px face/upper-body picture on first view (`scene/snapshot.ts`, head bone framing), stored in IndexedDB keyed by directory + PMX (`app/skinIcons.ts`); portrait until then (`SPEC §4.3`)
- [x] Automatic quality (FPS-based hardware scaling, steps 100/85/70/60 %, phones/tablets) + “High quality” switch in the light panel (`SPEC §3.6`)
- [x] `scripts/validate-overrides` (incl. `--online`) (done early in Phase 2)
- [x] `scripts/audit-assets` (`npm run audit:assets -- <dir> [--no-overrides]`: PMX texture table via babylon-mmd's parser → HEAD check → suggested `textureRewrite`; reproduces the Lucielle and Jinhsi fixes)
- [x] Device QA: emulation passed (iPhone 13, iPad Pro 11, Pixel 7, desktop — 60 s soak with orbiting on Mint Swimsuit, no errors, no context loss); owner checked real devices after the merge: OK (2026-12-17)
- [x] Accessibility basics: toolbar icons are real labelled buttons with a focus ring; Tab order toolbar → name/outfits → credit; Esc closes panels; hint/credit colours follow the theme; light icon turns dark on the light background

- [ ] `overrides.json` keys are model directories, but two outfits can share a folder with different PMX files (Furina default + 荒 skin): decide whether override keys need the PMX name too

## Phase 4 — Pose, reference sheet, local models ✅ (owner confirmed on real devices 2026-12-17)

- [x] 🕴 Pose mode: port upstream `PoseController` + ⟲ reset pose; touch-friendly handles; disabled without skeleton; IK off while posing (`SPEC §6`)
- [x] 🖼 Reference sheet: port upstream Design Sheet + 4/8/16-view modes, one labelled PNG, plain themed background, preview with Share/Download (`SPEC §7`). QR code not ported (needs a new dependency — owner to decide)
- [x] 📂 Local model: `.zip` (fflate 0.8.4, name-encoding detection) and `.bpmx` on all devices; folder drop/picker on desktop; multi-PMX chooser; large-file guard (`SPEC §8`)
- [x] Final device QA pass and performance check: pose, reference sheet and zip code load on first use (main bundle 2.0 → 1.85 MB); 60 s soak iPhone 13 / iPad Pro 11 / Pixel 7 / desktop emulation without errors. Real-device check by the owner after the merge
- [x] README user guide (no copyrighted screenshots unless owner-approved); docs sync (`SPEC`, `AGENTS`, `HANDOFF`)
- [x] Owner approved merge to `main` (2026-12-17)
- [x] Owner: real-device check of pose / reference sheet / local model — OK (2026-12-17)
- [ ] Optional (owner decision): QR code in the reference sheet header (needs `qrcode` dependency)

## Fixes after Phase 4

- [x] Local models (aplaybox 红蔷薇) had knees folded backwards through the dress until pose mode was turned on → IK is now off from the moment a model is shown (upstream characters unchanged)

## Phase 5 — UI redesign “Dark Glass Studio” (merged and live 2026-12-18; real-device check pending)

- [x] Owner confirms the full plan (2026-12-18)
- [x] Step 0: record decisions in `SPEC.md` (D17–D25, §12), ADR 0002 for `lucide` + self-hosted Inter
- [x] Step 1: design tokens (`ui/theme.css`), Inter, Lucide, top HUD, camera pill (Front/Side/Back/Ortho), one-time camera hint, glass toasts; interim tool rail (step 3 turns it into tabs) — owner approved 2026-12-18
- [x] Step 2: catalog (`ui/catalog/`): 400 px drawer / ¾ bottom sheet with swipe-down, All + game pills, search, sort select, rarity quick filter incl. NPC, Filters toggle, rarity-bar cards with outfit count, credits footer; old `characterPanel.ts`/`filterDefs.ts` and the non-clickable mascot tiles removed
- [x] Step 3: inspector (`ui/inspector/`): rail + 300 px panel / phone sheet with tabs Pose, Light, Background, Reference sheet, Open model; `scene/backdrop.ts` (Hoyo dark/light, Studio dark/light, Cutout checkerboard), background choice kept across characters and stored on the device; transparent reference sheet with Cutout; dialogs and toasts moved to `ui/overlay/` and restyled
- [x] Step 4: loading overlay (`app/loadingStatus.ts` + `ui/overlay/loadingOverlay.ts`, old `scene/loadingScreen.ts` and upstream GIFs removed); English `skinName` for the 16 Chinese-named outfit folders; unused `public/icons/*.svg` deleted; README guide (EN + TH), SPEC §4/§5/§7/§8/§12 updated
- [x] Owner approved steps 2–4 from screenshots and the merge to `main` (2026-12-18); `main` = f801779, Pages deploy green, live check passed
- [ ] Owner: real-device check (iPhone, iPad, Android, desktop) of the new UI and of their own local models

## Phase 6 — Toward income (owner plan 2026-12-19, D26–D27) — income goal dropped 2026-12-23 (D30)

Plan document: “แผนสร้างรายได้ Model 3D Viewer” (Claude Doc, owner has the link). Catalog stays non-commercial.

- [x] Step 1: Info popover non-commercial / no-affiliation note; optional GoatCounter visit counter (ADR 0003); Open Graph / X link preview with our own `public/og-image.png`; CI smoke test (`scripts/smoke.mjs`, job `smoke`)
- [ ] Owner: repo description, website and topics in GitHub (agents cannot change repository settings from the cloud session; steps in HANDOFF)
- [ ] Owner: create a free GoatCounter account and set the repository variable `GOATCOUNTER_URL` (steps in HANDOFF)
- [x] Step 2: VRM 0.x / 1.0 in “Open model” (ADR 0004): flat glTF/unlit look, pose handles by humanoid bone, reference sheets; CI smoke test opens a VRM 1.0 and a CC0 VRM 0.x sample
- [x] VRM toon look (owner asked 2026-12-20): MToon shade colour + ramp and outlines from the file, light follows the camera (ADR 0004)
- [ ] VRM follow-ups (owner to decide): hair/skirt spring bones, expressions, a built-in CC0 sample avatar, README pictures from CC0 models only
- [x] Step 3: reference sheet “Sheet details” — title, notes, colour swatches, watermark (SPEC §7)
- [x] Own identity, part 1 (D28): start screen, “Fan gallery”, Studio dark default, Phoshco credit only in Info / gallery footer / LICENSE, smoke checks for the start screen and gallery
- [x] Own identity, part 2: owner picked **AvaSheet**, coral (D28): name, tagline, logo mark on the start card and favicon, link-preview image, coral accent
- [ ] Optional (owner decision): QR code in the sheet header; option to hide the footer credit line on commissioned sheets

## Phase 7 — Private library: Honkai Impact 3rd & Ananta (D29, ADR 0005)

- [x] Private repositories `model-library-hi3` and `model-library-ananta`
- [x] Connect with a key, add many downloads at once (packs, nested zips, name guessing, automatic pictures), game tabs, rename, remove, disconnect (SPEC §13)
- [x] Unit tests (`npm test`), browser test of the whole flow on desktop + iPhone 13 with a stand-in for GitHub (`npm run smoke:library`), both in CI
- [ ] Owner: OK to merge to `main` (the live site needs it)
- [ ] Owner: create the key and add 2–3 Ananta + 2–3 HI3 models — **first real upload; not testable from the cloud session**
- [ ] After that: fix what the real files show (names, file types, brightness), then the rest of the games
- [ ] Ideas: more games in the library; reading `.rar`/`.7z` in the browser (needs a new package, ask first)

## Backlog (not scheduled — owner must re-enable)

- [ ] Dance motions + music + playback bar (removed in v1, D1)
- [ ] Physics (removed in v1, D1)
- [ ] Second character side by side (removed in v1, D1)
- [ ] Video/PV background
- [ ] PWA / offline cache
