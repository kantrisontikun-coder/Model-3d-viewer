// Automated smoke test in headless Chromium (CI job "smoke"; also usable locally).
// Loads the built site, waits for a character, and checks that the viewer works on a desktop
// and a phone viewport. Prints one line per check; in GitHub Actions they become annotations.
// Exit code 1 when any check fails. Screenshots are NOT saved (characters, AGENTS.md §3);
// instead the script measures how much of the view is not plain background.
//
// Usage: node scripts/smoke.mjs <baseUrl>   e.g. node scripts/smoke.mjs http://localhost:4173/
import { createRequire } from "node:module";

const { chromium, devices } = createRequire(import.meta.url)("playwright");
const base = process.argv[2];
if (!base) {
    console.error("usage: node scripts/smoke.mjs <baseUrl>");
    process.exit(2);
}
const inCi = !!process.env.GITHUB_ACTIONS;
let failed = 0;
const lines = [];
// GitHub keeps at most 10 annotations of each kind per step, so passes are collected into one
// summary notice at the end and only failures become separate error annotations.
const report = (ok, title, detail) => {
    if (!ok) failed++;
    const line = `${ok ? "PASS" : "FAIL"} ${title}: ${detail}`;
    lines.push(line);
    console.log(inCi && !ok ? `::error title=${title}::${line}` : line);
};

/**
 * Share of pixels in the centre that differ clearly from its first pixel (a drawn model ≈ 5–40 %),
 * plus a small JPEG of the whole view. With SMOKE_THUMBS=1 the JPEG is printed to the log as a
 * `THUMB <name> <base64>` line so a reviewer without a browser can look at it (never saved or committed).
 */
async function drawnShare(page) {
    const png = (await page.screenshot()).toString("base64");
    return page.evaluate(async b64 => {
        const img = new Image();
        img.src = "data:image/png;base64," + b64;
        await img.decode();
        const c = document.createElement("canvas");
        c.width = img.width; c.height = img.height;
        const g = c.getContext("2d");
        g.drawImage(img, 0, 0);
        // Middle third of the view, where the character stands.
        const x0 = Math.floor(img.width / 3), y0 = Math.floor(img.height / 6);
        const d = g.getImageData(x0, y0, Math.floor(img.width / 3), Math.floor(img.height * 2 / 3)).data;
        const r0 = d[0], g0 = d[1], b0 = d[2];
        let diff = 0;
        for (let i = 0; i < d.length; i += 4) {
            if (Math.abs(d[i] - r0) + Math.abs(d[i + 1] - g0) + Math.abs(d[i + 2] - b0) > 60) diff++;
        }
        const t = document.createElement("canvas");
        t.width = 640; t.height = Math.round(img.height * 640 / img.width);
        t.getContext("2d").drawImage(img, 0, 0, t.width, t.height);
        return { share: diff / (d.length / 4), thumb: t.toDataURL("image/jpeg", 0.7).split(",")[1] };
    }, png);
}
const thumbs = [];
const thumb = (name, data) => { if (process.env.SMOKE_THUMBS) thumbs.push([name, data]); };

const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const targets = [
    { name: "desktop", opts: { viewport: { width: 1280, height: 800 } } },
    { name: "iphone", opts: { ...devices["iPhone 13"] } }
].filter(t => !process.env.ONLY || t.name === process.env.ONLY); // ONLY=iphone runs one device

for (const t of targets) {
    const context = await browser.newContext(t.opts);
    const page = await context.newPage();
    const errors = [];
    const hosts = new Set();
    page.on("pageerror", e => errors.push(e.message));
    page.on("console", m => { if (m.type() === "error" && !/favicon/.test(m.text())) errors.push(m.text()); });
    page.on("request", r => hosts.add(new URL(r.url()).hostname));

    // Start screen: a visit without a character link opens on "open your own model" (2026-12-21).
    await page.goto(base, { waitUntil: "domcontentloaded" });
    const start = page.getByRole("heading", { level: 1 });
    let startShown = true;
    try {
        await start.waitFor({ state: "visible", timeout: 60000 });
        await page.waitForFunction(() => document.body.dataset.phase === "ready", null, { timeout: 120000 });
    } catch {
        startShown = false;
    }
    const sds = await page.evaluate(() => ({ ...document.body.dataset }));
    report(startShown && !sds.character, `${t.name}-start`, `start screen shown, character "${sds.character ?? ""}"`);
    thumb(`${t.name}-start`, (await drawnShare(page)).thumb);
    const galleryBtn = page.getByRole("button", { name: "Browse fan gallery" });
    let galleryOpen = false;
    if (await galleryBtn.isEnabled()) {
        await galleryBtn.click();
        try {
            await page.getByRole("dialog", { name: "Fan gallery" }).waitFor({ state: "visible", timeout: 5000 });
            galleryOpen = true;
        } catch {
            galleryOpen = false;
        }
        await page.waitForTimeout(500);
        thumb(`${t.name}-gallery`, (await drawnShare(page)).thumb);
    }
    report(galleryOpen, `${t.name}-gallery`, "Browse fan gallery opens the gallery");

    const t0 = Date.now();
    await page.goto(base + "#/hutao", { waitUntil: "domcontentloaded" });
    await page.reload({ waitUntil: "domcontentloaded" });
    let ready = true;
    try {
        await page.waitForFunction(() => document.body.dataset.phase === "fatal"
            || (document.body.dataset.character && document.body.dataset.loading === "false"), null, { timeout: 240000 });
        await page.waitForTimeout(2500);
    } catch {
        ready = false;
    }
    const ds = await page.evaluate(() => ({ ...document.body.dataset }));
    report(ready && ds.phase !== "fatal", `${t.name}-load`, `character "${ds.character ?? ""}", phase ${ds.phase}, ${Math.round((Date.now() - t0) / 1000)} s`);
    report(ds.missingTextures === "0", `${t.name}-textures`, `missing textures: ${ds.missingTextures}`);
    const { share, thumb: view } = await drawnShare(page);
    thumb(`${t.name}-view`, view);
    report(share > 0.03, `${t.name}-drawn`, `${(share * 100).toFixed(1)} % of the centre is drawn`);

    // Info popover: credits + non-commercial note (D21, D26).
    await page.getByRole("button", { name: "About and controls" }).click();
    const about = await page.getByRole("dialog", { name: "About this viewer" }).innerText();
    thumb(`${t.name}-about`, (await drawnShare(page)).thumb);
    report(/Phoshco/.test(about) && /non-commercial/.test(about), `${t.name}-about`, "credits and non-commercial note shown");
    await page.keyboard.press("Escape");

    const og = await page.evaluate(() => document.querySelector('meta[property="og:image"]')?.getAttribute("content") ?? "");
    report(og.endsWith("/og-image.png"), `${t.name}-og`, og || "no og:image");
    const counterExpected = !!process.env.EXPECT_COUNTER;
    report(hosts.has("gc.zgo.at") === counterExpected, `${t.name}-counter`, `counter script ${hosts.has("gc.zgo.at") ? "loaded" : "not loaded"} (expected ${counterExpected ? "loaded" : "off"})`);

    // Sheet details (Phase 6): title, notes, two colours and a watermark on a 4-view sheet.
    {
        await page.getByRole("button", { name: "Reference sheet", exact: true }).click();
        await page.getByText("Sheet details", { exact: true }).click();
        await page.getByRole("textbox", { name: "Sheet title" }).fill("Smoke Test OC");
        await page.getByRole("textbox", { name: "Sheet notes" }).fill("Height 160 cm. Eyes: green. ความสูง 160 ซม. ริบบิ้นอยู่ด้านซ้าย");
        const color = page.locator("input[type=color]");
        // fill() fires input + change, like closing the colour picker once.
        for (const c of ["#e05a47", "#3b6fd8"]) await color.fill(c);
        await page.getByRole("textbox", { name: "Watermark" }).fill("© smoke · preview");
        const chips = await page.getByRole("button", { name: /^Remove colour/ }).count();
        report(chips === 2, `${t.name}-details-colors`, `${chips} colour chips`);
        await page.getByRole("button", { name: /^4 views/ }).click();
        const img = page.getByRole("img", { name: "Reference sheet preview" });
        let sheet = null;
        try {
            await img.waitFor({ timeout: 120000 });
            sheet = await img.evaluate(async el => {
                await el.decode();
                const c = document.createElement("canvas");
                c.width = 640; c.height = Math.round(el.naturalHeight * 640 / el.naturalWidth);
                c.getContext("2d").drawImage(el, 0, 0, c.width, c.height);
                return { w: el.naturalWidth, h: el.naturalHeight, thumb: c.toDataURL("image/jpeg", 0.8).split(",")[1] };
            });
        } catch { /* reported below */ }
        const fileName = await page.getByText(/_4_views\.png/).first().innerText().catch(() => "");
        report(!!sheet && sheet.h / sheet.w > 0.6, `${t.name}-details-sheet`, sheet ? `${sheet.w} × ${sheet.h} px (taller with the details strip), ${fileName.split(",")[0]}` : "no sheet");
        report(/Smoke_Test_OC/.test(fileName), `${t.name}-details-title`, `file name uses the custom title: ${fileName.split(",")[0] || "none"}`);
        if (sheet) thumb(`${t.name}-details-sheet`, sheet.thumb);
        await page.getByRole("button", { name: "Close preview" }).click().catch(() => undefined);
        await page.keyboard.press("Escape");
    }

    // Local VRM models (SMOKE_VRM = comma-separated paths): open, draw, pose, reference sheet.
    for (const file of (process.env.SMOKE_VRM ?? "").split(",").filter(Boolean)) {
        const label = `${t.name}-vrm-${file.split("/").pop().replace(/\.vrm$/i, "")}`;
        const before = await page.evaluate(() => document.body.dataset.character);
        await page.locator("input[type=file][multiple]").first().setInputFiles(file);
        let opened = true;
        try {
            await page.waitForFunction(b => document.body.dataset.character !== b && document.body.dataset.loading === "false", before, { timeout: 120000 });
            await page.waitForTimeout(2000);
        } catch {
            opened = false;
        }
        const vds = await page.evaluate(() => ({ ...document.body.dataset }));
        report(opened, `${label}-open`, `character "${vds.character}"`);
        if (!opened) continue;
        const shot = await drawnShare(page);
        thumb(`${label}-front`, shot.thumb);
        report(shot.share > 0.03, `${label}-drawn`, `${(shot.share * 100).toFixed(1)} % of the centre is drawn`);
        report(vds.canPose === "true", `${label}-canpose`, `pose mode available: ${vds.canPose}`);
        report(Number(vds.vrmToon) > 0, `${label}-toon`, `${vds.vrmToon} materials with toon shading`);
        // Pose mode on: handles appear.
        await page.getByRole("button", { name: "Pose", exact: true }).click();
        const sw = page.getByRole("switch", { name: "Pose mode" });
        await sw.click();
        await page.waitForTimeout(2000);
        report(await sw.getAttribute("aria-checked") === "true", `${label}-posemode`, "pose mode switched on");
        thumb(`${label}-handles`, (await drawnShare(page)).thumb);
        await sw.click();
        // Reference sheet, 4 views.
        await page.getByRole("button", { name: "Reference sheet", exact: true }).click();
        await page.getByRole("button", { name: /^4 views/ }).click();
        const img = page.getByRole("img", { name: "Reference sheet preview" });
        let sheet = null;
        try {
            await img.waitFor({ timeout: 120000 });
            sheet = await img.evaluate(async el => {
                await el.decode();
                const c = document.createElement("canvas");
                c.width = 640; c.height = Math.round(el.naturalHeight * 640 / el.naturalWidth);
                const g = c.getContext("2d");
                g.fillStyle = "#808080"; g.fillRect(0, 0, c.width, c.height);
                g.drawImage(el, 0, 0, c.width, c.height);
                return { w: el.naturalWidth, h: el.naturalHeight, thumb: c.toDataURL("image/jpeg", 0.7).split(",")[1] };
            });
        } catch { /* reported below */ }
        report(!!sheet && sheet.w > 1000, `${label}-sheet`, sheet ? `${sheet.w} × ${sheet.h} px` : "no sheet");
        if (sheet) thumb(`${label}-sheet`, sheet.thumb);
        await page.getByRole("button", { name: "Close preview" }).click().catch(() => undefined);
        await page.keyboard.press("Escape");
    }

    report(errors.length === 0, `${t.name}-errors`, errors.length ? errors.slice(0, 3).join(" | ").slice(0, 400) : "no page errors");
    await context.close();
}
await browser.close();
if (inCi) {
    console.log(`::notice title=smoke summary::${lines.join(" | ")}`);
}
// Annotations are cut at 4 KB, so thumbnails go to the job log, one line each.
for (const [name, data] of thumbs) console.log(`THUMB ${name} ${data}`);
console.log(failed ? `${failed} check(s) failed` : "all checks passed");
// exitCode, not exit(): exit() would cut off the long THUMB lines still being written to a pipe.
process.exitCode = failed ? 1 : 0;
