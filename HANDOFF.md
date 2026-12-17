# HANDOFF — current state

> Read this first when resuming work. Overwrite the “Current state” section at the end of every
> task; append to the log. Rules: `AGENTS.md §6`.

## Current state

- **Phase:** 3 ✅ closed (owner confirmed on real devices, 2026-12-17); live at https://kantrisontikun-coder.github.io/Model-3d-viewer/. Phase 4 started.
- **Environment:** the cloud environment "Model-3d-viewer" allows `phoshco.github.io` and `kantrisontikun-coder.github.io`. The GitHub API for Phoshco's own repos is *not* reachable from this session.
- **Last update:** 2026-12-17 by Claude Code.
- **Done in this session:**
  - **Mint Swimsuit hands** fixed: the MMD runtime was never attached to any model (`viewerScene.showModel` checked the root mesh's `.skeleton`, always null). Also removes the black "string" lines, and the light now follows the body like upstream.
  - **Mint brightness** for all 3 outfits via `overrides.json` + new `specularScale` setting (swimsuit had a white specular, power 1). Sheet: `local-assets/screenshots/mint_before_after.png`.
  - 💡 **Light panel** (Brightness/Depth/Outline, Advanced, High quality, Reset, Copy fix as JSON; device-only; dot on the button while custom settings are on).
  - **Automatic quality** on phones/tablets (100/85/70/60 % resolution) + **High quality** switch.
  - **Outfit pictures** in the outfit strip (taken on first view, IndexedDB).
  - `npm run audit:assets -- <dir> [--no-overrides]` texture audit with rewrite suggestions.
  - Accessibility basics (keyboard buttons, Tab order, readable hint/credit text in light mode).
- **Versions:** `@babylonjs/* 8.45.3` + `babylon-mmd 1.1.0` (exact). ADR 0001.
- **Verification (all on this branch):** `npm run typecheck` ✓, `npm run lint` ✓, `npm run build` ✓, `npm run validate:overrides` ✓ (`--online` ✓), Playwright checks listed in the log.
- **Known notes:**
  - Main JS bundle ~1.7 MB (similar to upstream).
  - `overrides.json` keys are model directories; Furina's default and 荒 skin share one directory (different PMX), so an override would hit both (open item in PLAN).

## Open questions for the owner

1. ~~Approve Mint's new look~~ — approved 2026-12-17.
2. ~~Merge Phase 3 into `main`~~ — approved 2026-12-17.
3. ~~Real-device check~~ — owner: OK (2026-12-17).

## Next step (for the next agent / chat)

1. Phase 4 (`PLAN.md`): pose mode, reference sheet, local models.

## Log

| Date | Agent | Summary | Verification |
|---|---|---|---|
| 2026-12-17 | Claude Code | Phase 1: upstream cloned to `.tmp-upstream/` (ignored), audit of asset sources + Bug #1/#2 root causes (live URL probes, PMX/texture/toon-ramp analysis), wrote initial docs, MIT `LICENSE` with upstream credit, `.gitignore` incl. asset extensions. Commit `3853e1c`. | `git status`: only docs/config staged, no `.tmp-upstream/` or asset files |
| 2026-12-17 | Claude Code | Owner decision interview (4 rounds, D1–D16). Rewrote `SPEC.md` (v2.0: upstream-live data + `overrides.json`, classic lighting default, removed motion/physics/second character, added skin strip, reference-sheet modes, zip loader, auto quality, English UI), `PLAN.md`, `AGENTS.md` (new SOPs for overrides), `HANDOFF.md`, README; added a decision note to the audit. | Docs only; `git diff --cached --name-only` checked for forbidden files |
| 2026-12-17 | Claude Code | Phase 2: Vite+TS+Tailwind app (scene/loaders/rendering/ui/app/shared), upstream-live data + overrides, classic look port, texture rewrite + diagnostics, outfit strip, hash links, double-tap reset, CI + Pages workflows, screenshot + validate scripts, ADR 0001 (Babylon pin). Lucielle and Jinhsi fixed via overrides; Mint A/B screenshots ready. | typecheck ✓ lint ✓ validate:overrides ✓ build ✓; Playwright: Hu Tao/Lucielle/Mint/Acheron/Ellen/Jinhsi/Nanally/Paimon render, no GL errors; desktop + iPhone interaction test passed |
| 2026-12-17 | Claude Code | Session wrap-up: owner enabled GitHub Pages; Mint choice moved to the next chat; merge to `main` still pending approval. HANDOFF updated with branch instructions. | Docs only |
| 2026-12-17 | Claude Code | Owner approved merging Phase 2 into `main`; owner rejected Mint presets B/C (still much too bright). Mint fix moved to the next chat. | Docs only |
| 2026-12-17 | Claude Code | Merged to `main` (a5ccf6d); Pages deploy green; live site verified with a headless render of Lucielle. | Deploy workflow success; live render 0 missing textures |
| 2026-12-17 | Claude Code | Mint Swimsuit hands missing → cause: `viewerScene.showModel` checked the root mesh's `.skeleton` (always null), so the MMD runtime was never attached to any model; Babylon's fallback skeleton update gives NaN for bones listed before their parent (swimsuit elbows 30/31 → 64/66). Fixed by checking `mesh.metadata.skeleton`. The black "string" lines were the same bug (upstream has none). The directional light now also follows the body as upstream does. | typecheck ✓ lint ✓ build ✓; screenshots: Mint ×3, Hu Tao, Lucielle render, hands present |
| 2026-12-17 | Claude Code | Mint brightness: swimsuit cause = PMX specular (1,1,1) power 1 (other models use 0) → new `specularScale` render setting (settings, Material Normalizer, schema, SPEC §3.3). Default/Loungewear = flat clamp with pale textures → overrides. Values: Default `toon:false, diffuseScale 0.75`; Loungewear `diffuseScale 0.75`; Swimsuit `specularScale 0, diffuseScale 0.95`. Skin median luminance: Mint 196/200/194 vs Lucielle 210, Furina 218, Ellen 217 (was 217/222/255). AGENTS §5.3 extended. | typecheck ✓ lint ✓ build ✓ validate:overrides ✓ (+online); Hu Tao unchanged (diff 0.02); sheet `local-assets/screenshots/mint_before_after.png` |
| 2026-12-17 | Claude Code | Phase 3: 💡 light panel (`ui/lightPanel.ts`, `app/lightSettings.ts`, `app/look.ts` split out of the controller; filter helper moved to `app/panelList.ts`; icon `public/icons/light.svg`). | typecheck ✓ lint ✓ build ✓; Playwright desktop + iPhone 13: open, Brightness/Depth live, stored in localStorage, survives reload, Reset clears, Esc closes, Copy fix as JSON = `{"nte/chars/Mint/Mint":{"render":{…}}}`, no page errors |
| 2026-12-17 | Claude Code | Phase 3: automatic quality (`scene/quality.ts`, steps 100/85/70/60 %) + “High quality” switch (light panel → Advanced, `localStorage mv.highQuality.v1`, MSAA ×4). | typecheck ✓ lint ✓ build ✓; iPhone 13 emulation (SwiftShader, slow): 1170×1992 → 702×1195 after 20 s, High quality → 1170×1992; desktop stays 1280×800; no page errors |
| 2026-12-17 | Claude Code | Phase 3: `scripts/audit-assets.mjs` (`npm run audit:assets`). GitHub API for Phoshco repos is not reachable from this cloud session, so the script tries case variants with HEAD requests instead of reading the repo tree. | lint ✓; with overrides: Lucielle/Jinhsi/Mint swimsuit all reachable (exit 0); `--no-overrides`: suggests `tex/`→`TEX/` (Lucielle) and `Tex/cheek_00.tga`→`tex/` (Jinhsi), exit 1 |
| 2026-12-17 | Claude Code | Phase 3: outfit pictures (`scene/snapshot.ts`, `app/skinIcons.ts`, `app/outfitIcons.ts`, strip in `ui/nameOverlay.ts`, `modelKey` in `shared/upstream.ts`). Found: Furina default and 荒 skin share `gi/chars/Furina/Furina` (different PMX) — pictures are keyed by directory+PMX; overrides.json still keys by directory (open question in PLAN). | typecheck ✓ lint ✓ build ✓; Playwright: Mint ×3 pictures captured, kept after reload; Acheron/Diluc framing OK; Furina gets one picture per outfit; no page errors |
| 2026-12-17 | Claude Code | Phase 3: accessibility basics (`ui/toolbar.ts` buttons, `ui/corners.ts` theme colours, mount order in `ui/index.ts`). | typecheck ✓ lint ✓ build ✓; Playwright: all controls named and focusable (theme button disabled during stage mode, as upstream), Tab order Characters → Light → outfits → credit links; light-mode screenshot checked |
| 2026-12-17 | Claude Code | Phase 3 device QA (emulation) + handoff rewrite. | 60 s soak with orbiting on Mint Swimsuit: iPhone 13 (auto 60 % → 702×1195), iPad Pro 11, Pixel 7, desktop — no page/GL errors, no context-loss toast |
| 2026-12-17 | Claude Code | Owner approved Mint's new look and the Phase 3 merge; fast-forward merged into `main`. | Docs only; deploy result in the next row |
| 2026-12-17 | Claude Code | Phase 3 live: `main` = d4f8e15, Pages deploy green. | Deploy workflow success; live headless render: Mint Swimsuit (hands, normal colour), Mint Default, Hu Tao — 0 missing textures; live overrides.json has `specularScale` |
| 2026-12-17 | Claude Code | Owner confirmed Phase 3 on real devices; Phase 3 closed, Phase 4 started. | Docs only |
| 2026-12-17 | Claude Code | Phase 4: 🕴 pose mode (`features/pose/poseController.ts`, `app/poseMode.ts`); controller split into `app/characterLoader.ts` + `app/toaster.ts` (controller 217 lines); `Culling/ray` side effect for picking. | typecheck ✓ lint ✓ build ✓; Playwright (Hu Tao): 20 handles, elbow drag bends only the forearm, knee drag bends only that leg (IK off), Reset = start (pixel diff 0.0), click on empty deselects, orbit works while posing, double-click on handle keeps camera / on empty resets it, outfit switch turns pose off, David (exception) → button disabled; iPhone 13: tap 19 px from a handle selects it, far tap doesn't; no page errors |
| 2026-12-17 | Claude Code | Phase 4: 🖼 reference sheet (`features/referenceSheet/*`, `app/referenceSheets.ts`, `ui/sheetDialogs.ts`); filter data moved to `shared/gameFilters.ts`; sheet modes in `shared/sheetModes.ts`; `ViewerScene.withPlainCapture` (one snapshot at a time, background image/particles off) now also used by outfit pictures; particles moved to `scene/particles.ts`. Found: Babylon 8's render-target screenshot renders the normal scene (clear colour, background layer, particles), so per-texture settings were ignored. | typecheck ✓ lint ✓ build ✓; Playwright: Design Sheet (Hu Tao, dark) 4519×3540, 4 views (Mint Swimsuit), 16 views, 8 views light theme; posed elbow appears in the sheet; live view unchanged after capture (diff ≤0.02); iPhone 13: Design Sheet 3600×2820 (10 MP) + preview dialog; race test (sheet during outfit-picture capture) leaves background correct; no page errors |
| 2026-12-17 | Claude Code | Phase 4: 📂 local models (`loaders/localFiles.ts`, `app/localModels.ts`, `ui/openDialogs.ts`, `public/icons/open.svg`); `fflate` 0.8.4 added (approved in SPEC §1); `Character.game` may be `"Local"`. Test files in `local-assets/test-models/` and `local-assets/test-zips/` (git-ignored; Mint, Mint loungewear, Hu Tao from upstream; zips incl. GBK-named, two models, wrong case + macOS junk, no model, 315 MB-unpacked; `Mint.bpmx` made with babylon-mmd's BpmxConverter). | typecheck ✓ lint ✓ build ✓; Playwright desktop: mint.zip, hutao_gbk.zip (names decoded as GBK, 0 missing), hutao_utf8.zip, case+junk zip, Mint.bpmx, folder picker, drop of a zip → all 0 missing textures; two-model zip → chooser; no-model zip → error toast; pose + 4-view sheet on a local model; back to upstream restores the link. iPhone 13: dialog offers only zip/bpmx; 315 MB zip → warning, cancel keeps the current model; no page errors |
| 2026-12-17 | Claude Code | Phase 4: performance — `import()` for the pose controller (`app/poseMode.ts`, posable bone list in `features/pose/posableBones.ts`), reference sheet and zip reading (`loaders/zipFiles.ts` split from `localFiles.ts`). Main JS 1.85 MB; chunks poseController 134 KB, referenceSheet 10 KB, zipFiles 10 KB. | typecheck ✓ lint ✓ build ✓; re-ran pose (drag, reset = start, double-tap guard, outfit switch, David disabled), local models (drop, pose + sheet on local, mobile guard), light panel, outfit pictures, tab order; 60 s soak on 4 emulated devices — all pass, no page errors |
