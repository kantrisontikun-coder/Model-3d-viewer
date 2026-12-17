# ADR 0001 — Pin Babylon.js 8.45.3 + babylon-mmd 1.1.0 (not 9.15.0 + 1.3.0)

- Status: Accepted (2026-12-17, Phase 2)
- Context: `SPEC.md §1` preferred `babylon-mmd 1.3.0` + `@babylonjs/* 9.15.0` (the pair babylon-mmd 1.3.0 is tested with), with `1.1.0` + `8.45.3` as the documented fallback.

## Problem

With `@babylonjs/core 9.15.0` + `babylon-mmd 1.3.0`, every MMD character material that **receives shadows**
fails to draw. Chromium (ANGLE) reports on each frame:

```
GL_INVALID_OPERATION: glDrawElements: Mismatch between texture format and sampler type (signed/unsigned/float/shadow).
GL_INVALID_OPERATION: glDrawElements: Two textures of different types use the same sampler location.
```

Result: characters render as dark silhouettes. Reproduced in headless Chromium (SwiftShader WebGL2). These are
WebGL validation errors, which browsers enforce on every GPU, so real devices are affected too.

Isolation (same app code, same model):

| Variant | Result |
|---|---|
| 9.15.0 + 1.3.0, shadows on | ✗ silhouette, GL errors |
| 9.15.0 + 1.3.0, model not a shadow receiver/caster | ✓ renders |
| 9.15.0 + 1.3.0, without post-process pipeline | ✗ still broken |
| **8.45.3 + 1.1.0, shadows on** | ✓ renders, no GL errors (identical to the original site) |

## Decision

Pin `@babylonjs/core`, `@babylonjs/materials` = `8.45.3` and `babylon-mmd` = `1.1.0` (exact versions). This is also
the pair the original site runs (its bundle reports Babylon.js v8.45.3), so the look matches the original.

## Consequences

- No code changes were needed; the APIs we use are identical in both pairs.
- Revisit when a newer babylon-mmd/Babylon pair is released: upgrade in its own commit and re-run
  `scripts/screenshot.mjs` on Hu Tao (shadow visible on the ground, no GL errors in the log).
