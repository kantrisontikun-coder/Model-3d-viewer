# HANDOFF — current state

> Read this first when resuming work. Overwrite the “Current state” section at the end of every
> task; append to the log. Rules: `AGENTS.md §6`.

## Current state

- **Phase:** 2 — merged into `main` and **live** at https://kantrisontikun-coder.github.io/Model-3d-viewer/ (deploy workflow green, live render verified). Still open: **Mint is not fixed** (see below).
- **Environment:** the cloud environment "Model-3d-viewer" allows `phoshco.github.io` and `kantrisontikun-coder.github.io`.
- **Last update:** 2026-12-17 by Claude Code.
- **What works** (verified in headless Chromium against the live upstream host):
  - Original look: stage sphere, particles, shadow ground, HOYO background, classic lighting, upstream loading screen and icons.
  - Character panel with 6 game tabs, filters (identical to upstream), sort and fuzzy search.
  - Outfit strip under the name.
  - Links: `#/kazuha`, `#/mint/swimsuit`.
  - Double click/tap resets the camera.
  - Texture warning chip and missing-texture list; error toasts with Retry; context-loss toasts.
- **Fixed characters** (`public/overrides.json`):
  - Lucielle: `tex/` → `TEX/`, 0 missing (was 25).
  - Jinhsi: `Tex/cheek_00.tga` → `tex/`, found by the spot check.
- **Versions:** `@babylonjs/* 8.45.3` + `babylon-mmd 1.1.0` (exact). 9.15.0 + 1.3.0 broke shadow-receiving materials (`docs/adr/0001-pin-babylon-8-45-3.md`).
- **Verification:** `npm run typecheck` ✓, `npm run lint` ✓, `npm run validate:overrides` ✓ (`--online` ✓ with `NODE_USE_ENV_PROXY=1` in this container), `npm run build` ✓.
- **Screenshots** in `local-assets/screenshots/` (git-ignored):
  - `mint_compare.png` and `mint_swimsuit_compare.png` (A/B/C lighting for Mint)
  - `lucielle_fixed.png`, `hutao_v8.png`
  - `upstream_*.png` (the original site, for comparison)
- **Known notes:**
  - The main JS bundle is ~1.7 MB (similar to upstream). Lazy-loading can be done in Phase 3 if mobile first-load is slow.

## Open questions for the owner

1. **Mint is still a bug.**
   - Owner feedback (2026-12-17): options A, B **and** C in the comparison are all far brighter than other characters ("แสงมากกว่าตัวอื่นเยอะมากๆ"). The `depth` / `depth-strong` presets are **not** an acceptable fix.
   - Next agent: compare Mint side by side with a normal character (e.g. Hu Tao or Lucielle) under the same rig. Try stronger per-model settings in `overrides.json`, e.g. `diffuseScale` (scales diffuse + ambient together, see audit §2.3), `exposure`, `sphereAddStrength`, `toneMapping`.
   - Goal: Mint's skin and clothes match the brightness of other characters. Show the owner screenshots before committing.
   - Apply the fix to all 3 outfits: `nte/chars/Mint/Mint`, `…/Mint_loungewear`, `…/Mint_swimsuit`.

## Next step (for the next agent / chat)

1. Fix Mint as described above (the site is live at https://kantrisontikun-coder.github.io/Model-3d-viewer/; deploy verified 2026-12-17).
2. Start Phase 3 (`PLAN.md`).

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
