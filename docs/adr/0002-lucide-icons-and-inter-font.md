# ADR 0002 — Lucide icons and self-hosted Inter for the Phase 5 UI

- Status: Accepted (2026-12-18, Phase 5 step 0; owner approved in the redesign interview, Q6)
- Context: the owner asked for a “Dark Glass 3D Reference Studio” UI (`SPEC.md §12`) with one icon
  family and Inter as the typeface. Until now the UI used upstream PNG icons (menu, theme, mascot,
  pose, reference, search, sort) and two of our own SVGs, in mixed styles.

## Decision

1. **Icons: `lucide` 1.94.0** (ISC), pinned exactly. Imported per icon (`import { Info } from "lucide"`)
   so only the icons we use are bundled; turned into inline SVG by one helper (`src/ui/kit/icon.ts`).
   Game-art icons that Lucide cannot replace — element, weapon/path, rarity and game logos used as
   filters — stay as upstream URLs (`SPEC.md §2.1`).
2. **Font: `@fontsource-variable/inter` 5.3.2** (SIL OFL 1.1), pinned exactly. The woff2 files are
   bundled by Vite and served from our own GitHub Pages site. No Google Fonts: that would add a host
   (`AGENTS.md §3.5`) and send every visitor's address to a third party.

## Alternatives

- `lucide-static` sprite / copying SVG files into `public/`: no tree-shaking, or manual upkeep.
- A UI framework icon set (React/Lit): we stay framework-free (`SPEC.md §1`).
- System fonts only: does not match the requested look; Inter's numerals and small sizes suit the HUD.

## Consequences

- +2 runtime dependencies (both small, no dependencies of their own).
- The font adds roughly 50 KB per script subset actually used (latin only for our English UI).
- `public/icons/light.svg` and `public/icons/open.svg` are no longer used once Phase 5 is done and
  can be deleted then.
