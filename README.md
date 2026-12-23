# AvaSheet (repo: Model-3d-viewer)

**AvaSheet — your avatar, every angle.** Open your own VRM or MMD model, pose it and make
front/side/back reference sheets, free in the browser. Fan-made game characters are one click
away in the fan gallery.

A clean, modular web viewer for MMD models (`.pmx` / `.pmd` / `.bpmx`) that works on phones,
tablets and desktop, built on [Babylon.js](https://www.babylonjs.com/) and
[babylon-mmd](https://github.com/noname0310/babylon-mmd).

> **Status: Phase 5 — “Dark Glass Studio” interface.** Live: https://kantrisontikun-coder.github.io/Model-3d-viewer/ · See [`PLAN.md`](PLAN.md).

เว็บดูโมเดล MMD แบบ 3 มิติ ที่เขียนใหม่ให้เป็นโมดูล แก้ปัญหาการเรนเดอร์ (แสงล้น / โมเดลขาวล้วน)
ใช้ได้ทั้งมือถือ แท็บเล็ต และคอมพิวเตอร์ ภาพ 3D เหมือนเว็บต้นฉบับ (หน้าตาเมนูเป็นแบบกระจกมืดของเราเอง) รายชื่อตัวละครอัปเดตตามต้นฉบับอัตโนมัติ และซ่อมตัวที่พังผ่าน `public/overrides.json`

## Features

- “Dark Glass Studio” interface: floating glass panels around a full-screen 3D view; the 3D look of the original site stays (background, element stage, classic lighting)
- Character lists, models and art are read live from the original host, so new characters appear automatically
- Per-character fixes in `public/overrides.json` (e.g. Lucielle's missing textures, Mint's brightness, English outfit names)
- Visible English warning when textures are missing (no more silent “all-white” models)
- Character catalog with All + one pill per game, search, sort, rarity filter (incl. NPC) and element/weapon filters
- Outfit pills next to the name, with a small picture of each outfit
- Camera pill: Front, Side, Back and an orthographic (no perspective) view for proportion-true references
- Tools on the right: Pose, Light, Background (stage, Hoyo images, studio dark/light, transparent Cutout), Reference sheet (Design Sheet, 4 / 8 / 16 views; transparent PNG with Cutout), Open model (`.zip` / `.bpmx`, folders on desktop)
- Automatic quality on slower phones, “High quality” switch

- Private library (site owner): whole games of your own downloads in a locked GitHub repository, on every device ([`SPEC.md §13`](SPEC.md))

Not in version 1: dance motions, music, physics, second character.

## User guide

| To… | Do this |
|---|---|
| Start | Without a link the site opens on a start card: **Open your model** or **Browse fan gallery** |
| Pick a fan-gallery character | Grid button (top left) or **Browse fan gallery** → game pill or **All** → tap a portrait. Search, sort, rarity and **Filters** are above the grid. On phones the list slides up from the bottom; swipe it down to close |
| Change outfit | Tap an outfit pill next to the name. The picture appears after you have opened that outfit once |
| Move the camera | Drag to turn, pinch or scroll to zoom, two fingers (right mouse button) to pan. **Double tap / double click** to go back to the front view. The **Info** button (top right) shows this too |
| Look from a fixed side | Bottom pill: **Front**, **Side**, **Back**. **Ortho** removes perspective so proportions stay true |
| Share a character | Copy the address: `…/#/hutao` or `…/#/mint/swimsuit` |
| Adjust the light | Sun icon on the right → Brightness, Depth, Outline. **Advanced** has everything else, including **High quality**. **Reset** goes back to normal. Your settings stay on this device only — a yellow dot on the icon means they are on |
| Change the background | Picture icon on the right → Stage, Night/Day sky, Studio dark/light or **Cutout** (transparent). New visitors start on Studio dark. Your choice is kept when you change character |
| Pose | Figure icon on the right → turn on **Pose mode** → tap a blue dot on a joint → drag a coloured ring. **Reset pose** goes back to the standing pose |
| Make a reference sheet | Frame icon on the right → Design Sheet or 4 / 8 / 16 views → wait → **Share or save to Photos** (phones) or **Download PNG**. Uses the current pose; with **Cutout** the PNG is transparent. **Sheet details** adds your own title, notes, colour swatches and a watermark |
| Open your own model | **Open model** (top right) → **Open .zip, .bpmx or .vrm** (a zip of the model folder: `.pmx`/`.pmd` + textures, a `.bpmx`, or a VRM avatar, shown with its own toon shading and outline). On a computer you can also open a folder or drop files onto the page. Nothing is uploaded. VRM avatars show flat colours (no toon shading or hair physics yet) |
| Keep whole games in a private library | **Open model** → *My library* → **Connect my library** and follow the three steps (needs the owner's private GitHub repositories). Then **Add models**: pick many `.zip` files at once, check the names, **Add**. The games appear in the gallery with a lock. Unpack `.rar`/`.7z` first |
| Missing textures | An amber “N missing” chip appears next to the name; tap it to see which files |

### คู่มือภาษาไทยแบบย่อ

- **หน้าแรก:** ถ้าเข้าเว็บโดยไม่มีลิงก์ตัวละคร จะเจอการ์ด "Open your model" (เปิดโมเดลของตัวเอง) และ "Browse fan gallery" (ดูตัวละครเกมที่แฟนทำ)
- **เลือกตัวละคร:** กดปุ่มตาราง (มุมซ้ายบน) → เลือกเกมหรือ All → แตะรูปตัวละคร (มีช่องค้นหา, เรียงลำดับ, กรองระดับดาว/NPC และปุ่ม Filters) บนมือถือรายชื่อจะเลื่อนขึ้นจากด้านล่าง ปัดลงเพื่อปิด
- **เปลี่ยนชุด:** แตะปุ่มชุดข้างชื่อ (รูปชุดจะขึ้นหลังจากเคยเปิดชุดนั้นครั้งแรก)
- **กล้อง:** ลากเพื่อหมุน, จีบนิ้ว/เลื่อนลูกกลิ้งเพื่อซูม, **แตะสองครั้ง** เพื่อกลับมุมหน้าตรง ปุ่มด้านล่าง Front / Side / Back หมุนไปมุมนั้น, Ortho ดูแบบไม่มีระยะลึก (สัดส่วนตรง)
- **แสง (ไอคอนพระอาทิตย์ด้านขวา):** ปรับ Brightness / Depth / Outline, ในหัวข้อ Advanced มีตัวเลือกเพิ่มและสวิตช์ High quality, กด Reset เพื่อกลับค่าเดิม (ค่าที่ปรับเก็บเฉพาะเครื่องนี้)
- **พื้นหลัง (ไอคอนรูปภาพด้านขวา):** Stage, Night/Day sky, Studio มืด/สว่าง หรือ Cutout (พื้นใส) เลือกแล้วจำไว้แม้เปลี่ยนตัวละคร
- **จัดท่า (ไอคอนรูปคนด้านขวา):** เปิด Pose mode → แตะจุดสีฟ้าที่ข้อต่อ → ลากวงแหวนสีเพื่อหมุน, ปุ่ม Reset pose คืนท่าเดิม
- **ภาพ reference sheet (ไอคอนกรอบด้านขวา):** เลือก Design Sheet หรือ 4/8/16 มุม → รอสักครู่ → กด Share / Download PNG ถ้าเปิด Cutout ไว้ ภาพจะเป็นพื้นใส กด **Sheet details** เพื่อใส่ชื่อ โน้ต จานสี และลายน้ำ (ลายน้ำจำไว้ในเครื่องนี้)
- **เปิดโมเดลของตัวเอง:** กด Open model (มุมขวาบน) → เลือกไฟล์ .zip (โฟลเดอร์โมเดลที่มี .pmx + รูปพื้นผิว), .bpmx หรือ .vrm (โมเดล VTuber), บนคอมลากไฟล์/โฟลเดอร์มาวางบนหน้าเว็บได้เลย ไฟล์ไม่ถูกอัปโหลดไปไหน โมเดล VRM จะแสดงพร้อมเงาแบบการ์ตูนและเส้นขอบตามค่าในไฟล์ (ผมยังไม่ขยับ) จัดท่าและทำ reference sheet ได้
- **คลังส่วนตัว (เฉพาะเจ้าของเว็บ):** กด Open model → ส่วน My library → Connect my library → ทำตาม 3 ขั้นตอนเพื่อใส่กุญแจจาก GitHub → กด Add models แล้วเลือกไฟล์ .zip หลายไฟล์พร้อมกัน → ตรวจชื่อ → กด Add เกมจะขึ้นเป็นแท็บรูปแม่กุญแจในรายชื่อตัวละคร ไฟล์ .rar / .7z ต้องแตกไฟล์ก่อน กุญแจเก็บในเบราว์เซอร์เครื่องนั้นเท่านั้น ห้ามส่งให้คนอื่น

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
npm test                     # unit tests (Node ≥ 22.18)
npm run validate:overrides   # checks public/overrides.json (add -- --online to check upstream too)
npm run audit:assets -- <model directory>   # checks every texture URL, suggests textureRewrite fixes
npm run build                # production build to dist/
npx vite preview             # serve dist/ (http://localhost:4173)
npm run smoke:library -- http://localhost:4173/   # browser test of the private library (needs Playwright)
node scripts/screenshot.mjs http://localhost:4173/ hutao=#/hutao   # headless screenshots → local-assets/
```

Links: `#/<character>` opens a character (fuzzy: `#/kazuha`), `#/<character>/<outfit>` an outfit (`#/mint/swimsuit`).

### Deploy (GitHub Pages)

Pushing to `main` runs `.github/workflows/deploy.yml`. One-time setup by the repository owner:
**Settings → Pages → Build and deployment → Source: GitHub Actions**.
The site is then served at `https://kantrisontikun-coder.github.io/Model-3d-viewer/`.

### Visit counter (optional)

Off until the owner sets it up (ADR 0003): create a free site at [goatcounter.com](https://www.goatcounter.com/),
then in GitHub **Settings → Secrets and variables → Actions → Variables → New repository variable**:
name `GOATCOUNTER_URL`, value `https://<your-code>.goatcounter.com/count`. The next deploy turns it on.

### Fixing a character

Edit `public/overrides.json` — see `AGENTS.md §4` (texture path rewrites, per-character lighting, outfit names).

## Assets & copyright

This repository contains **no** 3D models, textures, motions, music or video, and never will.
Models, textures and art are loaded at runtime from the original project's host
(`phoshco.github.io`), from files on your own device, or from the owner's private library. They remain the property of their
authors and rights holders.

## Credits & license

- Code and docs: [MIT](LICENSE).
- Inspired by and partly derived from [Phoshco/model-viewer](https://github.com/Phoshco/model-viewer)
  (MIT, © 2024 Phoshco). Thank you!
- [babylon-mmd](https://github.com/noname0310/babylon-mmd) (MIT, © noname0310),
  [Babylon.js](https://github.com/BabylonJS/Babylon.js) (Apache-2.0),
  [fflate](https://github.com/101arrowz/fflate) (MIT) and [MiniSearch](https://github.com/lucaong/minisearch) (MIT).
