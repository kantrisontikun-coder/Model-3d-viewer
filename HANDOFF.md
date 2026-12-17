# HANDOFF — current state

> Read this first when resuming work. Overwrite the “Current state” section at the end of every
> task; append to the log. Rules: `AGENTS.md §6`.

## Current state

- **Phase:** 1 complete; owner decision interview complete (`SPEC.md §11`, D1–D16). Waiting for the owner's go-ahead to start Phase 2.
- **Last update:** 2026-12-17 by Claude Code.
- **Code:** none yet (documentation only).
- **Scope summary (SPEC v2.0):**
  - Reproduce the original site's look/layout; classic upstream lighting is the default.
  - Data, models, art and backgrounds are read live from `phoshco.github.io`; lists follow upstream automatically.
  - Our repo stores only `public/overrides.json` for per-character fixes.
  - Removed for v1: dance/music/playback, physics, second character, ☕ button, analytics.
  - Kept: posing.
  - New: skin strip, light panel, reference sheet modes (4/8/16), local `.zip`/`.bpmx`, auto quality, English UI.
- **Known fixes to ship in Phase 2** (details: `docs/UPSTREAM_AUDIT.md`):
  - **Lucielle (all white):** 25/25 textures 404 because the live host serves `TEX/` while the PMX asks for `tex/`. Fix with a `textureRewrite` override (`tex/` → `TEX/`, ignore case).
  - **Mint (washed out):** the classic light sum of 1.2 is clamped in the babylon-mmd shader. Fix with a per-model `render.lightPreset`; the owner picks the preset from A/B screenshots.
- **Stack decided:**
  - Vite 8, TypeScript 5.9 strict, Tailwind v4.
  - `@babylonjs/*` 9.x pinned to one exact version, `babylon-mmd` 1.3.0. Fallback: 1.1.0 + Babylon 8.45.3.
  - `fflate` for zip loading, `minisearch` for search.
- **Environment note:** the personal cloud environment “Model-3d-viewer” allows `phoshco.github.io`, which is needed for live checks and Playwright screenshots.

## Open questions for the owner

None. Next owner action: say “start Phase 2”. During Phase 2 the owner will be asked to enable GitHub Pages (click-by-click) and to pick Mint's lighting from screenshots.

## Next step

Phase 2 in `PLAN.md`, starting with the scaffold and version pinning, then the upstream list loader + overrides, then the scene port with the classic rig.

## Log

| Date | Agent | Summary | Verification |
|---|---|---|---|
| 2026-12-17 | Claude Code | Phase 1: upstream cloned to `.tmp-upstream/` (ignored), audit of asset sources + Bug #1/#2 root causes (live URL probes, PMX/texture/toon-ramp analysis), wrote initial docs, MIT `LICENSE` with upstream credit, `.gitignore` incl. asset extensions. Commit `3853e1c`. | `git status`: only docs/config staged, no `.tmp-upstream/` or asset files |
| 2026-12-17 | Claude Code | Owner decision interview (4 rounds, D1–D16). Rewrote `SPEC.md` (v2.0: upstream-live data + `overrides.json`, classic lighting default, removed motion/physics/second character, added skin strip, reference-sheet modes, zip loader, auto quality, English UI), `PLAN.md`, `AGENTS.md` (new SOPs for overrides), `HANDOFF.md`, README; added a decision note to the audit. | Docs only; `git diff --cached --name-only` checked for forbidden files |
