# Model-3d-viewer

A clean, modular web viewer for MMD models (`.pmx` / `.pmd` / `.bpmx`) that works on phones,
tablets and desktop, built on [Babylon.js](https://www.babylonjs.com/) and
[babylon-mmd](https://github.com/noname0310/babylon-mmd).

> **Status: Phase 1 done — specification agreed (SPEC v2.0).** No application code yet. See [`PLAN.md`](PLAN.md).

เว็บดูโมเดล MMD แบบ 3 มิติ ที่เขียนใหม่ให้เป็นโมดูล แก้ปัญหาการเรนเดอร์ (แสงล้น / โมเดลขาวล้วน)
ใช้ได้ทั้งมือถือ แท็บเล็ต และคอมพิวเตอร์ หน้าตาเหมือนเว็บต้นฉบับ รายชื่อตัวละครอัปเดตตามต้นฉบับอัตโนมัติ และซ่อมตัวที่พังผ่าน `public/overrides.json`

## Planned features

- Same look and layout as the original site (background, element stage, classic lighting, character panel with game tabs, filters and search)
- Character lists, models and art are read live from the original host, so new characters appear automatically
- Per-character fixes in `public/overrides.json` (e.g. Lucielle's missing textures, Mint's overexposure)
- Visible English warning when textures are missing (no more silent “all-white” models)
- Pick any outfit (skin) directly from a strip under the character name
- Light panel: Brightness / Depth / Outline + Advanced options (saved on your device only)
- Pose mode and reference sheets (Design Sheet, 4 / 8 / 16 views) as one PNG
- Open your own model from your device: `.zip` or `.bpmx` on any device, folders on desktop
- Automatic quality on slower phones, “High quality” switch
- Static deploy to GitHub Pages via GitHub Actions

Not in version 1: dance motions, music, physics, second character.

## Documentation map

| File | Purpose |
|---|---|
| [`SPEC.md`](SPEC.md) | Functional & technical specification |
| [`PLAN.md`](PLAN.md) | Phases and checklists |
| [`HANDOFF.md`](HANDOFF.md) | Current state and next step (read first when resuming) |
| [`AGENTS.md`](AGENTS.md) | Rules for every AI agent / contributor (single source of truth) |
| [`CLAUDE.md`](CLAUDE.md) | Pointer to `AGENTS.md` |
| [`docs/UPSTREAM_AUDIT.md`](docs/UPSTREAM_AUDIT.md) | Analysis of the upstream project and root causes of the two rendering bugs |

## Development

Coming in Phase 2 (Vite + TypeScript + Tailwind CSS). Planned commands:

```bash
npm ci
npm run dev        # local dev server
npm run typecheck  # tsc --noEmit
npm run build      # production build to dist/
```

## Assets & copyright

This repository contains **no** 3D models, textures, motions, music or video, and never will.
Models, textures and art are loaded at runtime from the original project's host
(`phoshco.github.io`) or from files on your own device. They remain the property of their
authors and rights holders.

## Credits & license

- Code and docs: [MIT](LICENSE).
- Inspired by and partly derived from [Phoshco/model-viewer](https://github.com/Phoshco/model-viewer)
  (MIT, © 2024 Phoshco). Thank you!
- [babylon-mmd](https://github.com/noname0310/babylon-mmd) (MIT, © noname0310) and
  [Babylon.js](https://github.com/BabylonJS/Babylon.js) (Apache-2.0).
