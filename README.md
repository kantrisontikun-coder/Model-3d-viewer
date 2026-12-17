# Model-3d-viewer

A clean, modular web viewer for MMD models (`.pmx` / `.pmd` / `.bpmx`) that works on phones,
tablets and desktop, built on [Babylon.js](https://www.babylonjs.com/) and
[babylon-mmd](https://github.com/noname0310/babylon-mmd).

> **Status: Phase 2 — core viewer built.** Live site: enabled after the first deploy to `main` (see below). See [`PLAN.md`](PLAN.md).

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

Requires Node ≥ 22.12.

```bash
npm ci
npm run dev                  # local dev server (http://localhost:5173)
npm run typecheck            # tsc --noEmit
npm run lint
npm run validate:overrides   # checks public/overrides.json (add -- --online to check upstream too)
npm run build                # production build to dist/
npx vite preview             # serve dist/ (http://localhost:4173)
node scripts/screenshot.mjs http://localhost:4173/ hutao=#/hutao   # headless screenshots → local-assets/
```

Links: `#/<character>` opens a character (fuzzy: `#/kazuha`), `#/<character>/<outfit>` an outfit (`#/mint/swimsuit`).

### Deploy (GitHub Pages)

Pushing to `main` runs `.github/workflows/deploy.yml`. One-time setup by the repository owner:
**Settings → Pages → Build and deployment → Source: GitHub Actions**.
The site is then served at `https://kantrisontikun-coder.github.io/Model-3d-viewer/`.

### Fixing a character

Edit `public/overrides.json` — see `AGENTS.md §4` (texture path rewrites, per-character lighting, outfit names).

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
