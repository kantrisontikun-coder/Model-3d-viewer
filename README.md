# Model-3d-viewer

A clean, modular, mobile-first web viewer for MMD models (`.pmx` / `.pmd` / `.bpmx`) with motion
(`.vmd` / `.bvmd`) and audio playback, built on [Babylon.js](https://www.babylonjs.com/) and
[babylon-mmd](https://github.com/noname0310/babylon-mmd).

> **Status: Phase 1 — specification only.** No application code yet. See [`PLAN.md`](PLAN.md).

เว็บดูโมเดล MMD แบบ 3 มิติ ที่เขียนใหม่ให้เป็นโมดูล แก้ปัญหาการเรนเดอร์ (แสงล้น / โมเดลขาวล้วน)
และออกแบบให้ใช้บนมือถือเป็นหลัก รายชื่อตัวละครจัดการผ่าน `public/models.json` โดยไม่ต้องแก้โค้ด

## Planned features

- Correct MMD toon lighting with presets, exposure/contrast/tone mapping and a per-model Material Normalizer
- Visible texture-error reporting (no more silent “all-white” models)
- Character list from `public/models.json` — add/update characters without touching code
- Mobile-first UI: bottom sheets, search, hide-UI mode, reset camera
- Live Lighting & Shader panel with “Copy as JSON” for per-model tuning
- Load your own files locally (drag & drop / picker): `.bpmx`, `.pmx` folders, `.vmd`, `.mp3`/`.wav`
- Static deploy to GitHub Pages via GitHub Actions

Full details: [`SPEC.md`](SPEC.md).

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
Models are referenced by URL from `public/models.json` (each entry carries credits) or loaded
locally from your own device. Respect the terms of each model's author and rights holder.

## Credits & license

- Code and docs: [MIT](LICENSE).
- Inspired by and partly derived from [Phoshco/model-viewer](https://github.com/Phoshco/model-viewer)
  (MIT, © 2024 Phoshco). Thank you!
- [babylon-mmd](https://github.com/noname0310/babylon-mmd) (MIT, © noname0310) and
  [Babylon.js](https://github.com/BabylonJS/Babylon.js) (Apache-2.0).
