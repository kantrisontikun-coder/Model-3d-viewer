# HANDOFF — current state

> Read this first when resuming work. Overwrite the “Current state” section at the end of every
> task; append to the log. Rules: `AGENTS.md §6`.

## Current state

- **Phase:** 2 — code complete on branch `claude/friendly-lamport-e5cq3s`; **waiting for the owner** on 3 things (see "Open questions").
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
  - Some models show straight black "string" lines in the rest pose (e.g. Mint Swimsuit). They are part of the model; upstream shows the same.

## Open questions for the owner

1. Mint lighting: pick **B (depth)** or **C (depth strong)** from the comparison images. It will be applied to all 3 Mint outfits: `nte/chars/Mint/Mint`, `…/Mint_loungewear`, `…/Mint_swimsuit`.
2. Permission to merge this work into `main`. That triggers the Pages deploy.
3. Enable Pages once: Settings → Pages → Source: GitHub Actions.

## Next step

After the owner answers:
1. Add Mint's `render.lightPreset` to the overrides for all three outfits.
2. Merge to `main` and confirm the Actions deploy is green.
3. Record the live URL in `README.md`.
4. Start Phase 3.

## Log

| Date | Agent | Summary | Verification |
|---|---|---|---|
| 2026-12-17 | Claude Code | Phase 1: upstream cloned to `.tmp-upstream/` (ignored), audit of asset sources + Bug #1/#2 root causes (live URL probes, PMX/texture/toon-ramp analysis), wrote initial docs, MIT `LICENSE` with upstream credit, `.gitignore` incl. asset extensions. Commit `3853e1c`. | `git status`: only docs/config staged, no `.tmp-upstream/` or asset files |
| 2026-12-17 | Claude Code | Owner decision interview (4 rounds, D1–D16). Rewrote `SPEC.md` (v2.0: upstream-live data + `overrides.json`, classic lighting default, removed motion/physics/second character, added skin strip, reference-sheet modes, zip loader, auto quality, English UI), `PLAN.md`, `AGENTS.md` (new SOPs for overrides), `HANDOFF.md`, README; added a decision note to the audit. | Docs only; `git diff --cached --name-only` checked for forbidden files |
| 2026-12-17 | Claude Code | Phase 2: Vite+TS+Tailwind app (scene/loaders/rendering/ui/app/shared), upstream-live data + overrides, classic look port, texture rewrite + diagnostics, outfit strip, hash links, double-tap reset, CI + Pages workflows, screenshot + validate scripts, ADR 0001 (Babylon pin). Lucielle and Jinhsi fixed via overrides; Mint A/B screenshots ready. | typecheck ✓ lint ✓ validate:overrides ✓ build ✓; Playwright: Hu Tao/Lucielle/Mint/Acheron/Ellen/Jinhsi/Nanally/Paimon render, no GL errors; desktop + iPhone interaction test passed |
