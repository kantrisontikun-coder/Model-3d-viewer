# HANDOFF — current state

> Read this first when resuming work. Overwrite the “Current state” section at the end of every
> task; append to the log. Rules: `AGENTS.md §6`.

## Current state

- **Phase:** 1 complete — awaiting owner review before Phase 2.
- **Last update:** 2026-12-17 by Claude Code (Phase 1 session).
- **Code:** none yet (documentation only).
- **Key findings** (details: `docs/UPSTREAM_AUDIT.md`):
  - Bug #1 (Mint washed out): light sum 1.2 + white ground colour → babylon-mmd clamps the light factor to 1.0 before multiplying the texture → no shading on toon materials. Fix = light rig ≤ 1.0 + Material Normalizer + exposure/tone-mapping controls.
  - Bug #2 (Lucielle white): 25/25 texture URLs 404 on `phoshco.github.io` — PMX asks for `tex/…`, live Pages still serves `TEX/…` (rename fix never deployed); `Tex\cheek_00.tga` case mismatch will persist. Fix on our side = texture diagnostics + UI warning + asset audit script.
- **Stack decided:** Vite 8, TypeScript 5.9 strict, Tailwind v4, `@babylonjs/*` 9.x (one exact version), `babylon-mmd` 1.3.0 (fallback: 1.1.0 + Babylon 8.45.3).
- **Environment note:** a personal cloud environment “Model-3d-viewer” was created for this repo that additionally allows `phoshco.github.io` (used to probe live asset URLs).

## Open questions for the owner

See `SPEC.md §10`: asset host for `models.json`, grouping/filters, physics timing.

## Next step

Owner reviews Phase 1 docs. On approval, start **Phase 2** in `PLAN.md`: scaffold Vite + TS + Tailwind, pin Babylon/babylon-mmd, then the rendering core (lighting presets, Material Normalizer, texture diagnostics) with a Playwright A/B screenshot check.

## Log

| Date | Agent | Summary | Verification |
|---|---|---|---|
| 2026-12-17 | Claude Code | Phase 1: upstream cloned to `.tmp-upstream/` (ignored), audit of asset sources + Bug #1/#2 root causes (live URL probes, PMX/texture/toon-ramp analysis), wrote `SPEC.md`, `PLAN.md`, `AGENTS.md`, `CLAUDE.md`, `HANDOFF.md`, `docs/UPSTREAM_AUDIT.md`, `README.md`, MIT `LICENSE` with upstream credit, `.gitignore` incl. asset extensions | `git status` checked: only docs/config files staged, no `.tmp-upstream/` or asset files |
