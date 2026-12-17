# HANDOFF — current state

> Read this first when resuming work. Overwrite the “Current state” section at the end of every
> task; append to the log. Rules: `AGENTS.md §6`.

## Current state

- **Phase:** 2 — code complete on branch `claude/friendly-lamport-e5cq3s` (not yet on `main`). GitHub Pages is enabled; still open: Mint lighting choice + permission to merge to `main`.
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

1. ~~Enable Pages~~ — **done by the owner** (Settings → Pages → Source: GitHub Actions, 2026-12-17).
2. **Mint lighting: B (depth) or C (depth strong)?** The owner will decide in a new chat. Comparison images: `local-assets/screenshots/mint_compare.png`, `mint_swimsuit_compare.png`. They are git-ignored, so regenerate them with `scripts/screenshot.mjs` and `TWEAKS='{"lightPreset":"…"}'`.
3. **Merge to `main`** — not done yet; ask the owner for explicit permission. Pushing `main` triggers the Pages deploy.

## Next step (for the next agent / chat)

> ⚠ Phase 2 code lives on branch **`claude/friendly-lamport-e5cq3s`**, not on `main`. Start from that branch:
> `git fetch origin claude/friendly-lamport-e5cq3s && git checkout claude/friendly-lamport-e5cq3s` (or merge it into your branch).

1. Get Mint's choice from the owner. Add `"render": { "lightPreset": "depth" | "depth-strong" }` to `public/overrides.json` for:
   - `nte/chars/Mint/Mint`
   - `nte/chars/Mint/Mint_loungewear`
   - `nte/chars/Mint/Mint_swimsuit`
2. Record the chosen values in `SPEC.md §3.2`.
3. Run the gate (`AGENTS.md §6`).
4. With the owner's OK, merge into `main` and push. Check that the "Deploy to GitHub Pages" workflow is green and that `https://kantrisontikun-coder.github.io/Model-3d-viewer/` loads.
5. Write the live URL into `README.md`.
6. Start Phase 3 (`PLAN.md`).

## Log

| Date | Agent | Summary | Verification |
|---|---|---|---|
| 2026-12-17 | Claude Code | Phase 1: upstream cloned to `.tmp-upstream/` (ignored), audit of asset sources + Bug #1/#2 root causes (live URL probes, PMX/texture/toon-ramp analysis), wrote initial docs, MIT `LICENSE` with upstream credit, `.gitignore` incl. asset extensions. Commit `3853e1c`. | `git status`: only docs/config staged, no `.tmp-upstream/` or asset files |
| 2026-12-17 | Claude Code | Owner decision interview (4 rounds, D1–D16). Rewrote `SPEC.md` (v2.0: upstream-live data + `overrides.json`, classic lighting default, removed motion/physics/second character, added skin strip, reference-sheet modes, zip loader, auto quality, English UI), `PLAN.md`, `AGENTS.md` (new SOPs for overrides), `HANDOFF.md`, README; added a decision note to the audit. | Docs only; `git diff --cached --name-only` checked for forbidden files |
| 2026-12-17 | Claude Code | Phase 2: Vite+TS+Tailwind app (scene/loaders/rendering/ui/app/shared), upstream-live data + overrides, classic look port, texture rewrite + diagnostics, outfit strip, hash links, double-tap reset, CI + Pages workflows, screenshot + validate scripts, ADR 0001 (Babylon pin). Lucielle and Jinhsi fixed via overrides; Mint A/B screenshots ready. | typecheck ✓ lint ✓ validate:overrides ✓ build ✓; Playwright: Hu Tao/Lucielle/Mint/Acheron/Ellen/Jinhsi/Nanally/Paimon render, no GL errors; desktop + iPhone interaction test passed |
| 2026-12-17 | Claude Code | Session wrap-up: owner enabled GitHub Pages; Mint choice moved to the next chat; merge to `main` still pending approval. HANDOFF updated with branch instructions. | Docs only |
