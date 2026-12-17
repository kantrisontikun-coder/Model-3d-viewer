// Renders characters in headless Chromium and saves screenshots to local-assets/screenshots/
// (git-ignored — screenshots of characters must never be committed, AGENTS.md §3).
//
// Usage: node scripts/screenshot.mjs <baseUrl> <name>=<hash> [<name>=<hash> ...]
//   e.g. node scripts/screenshot.mjs http://localhost:4173/ lucielle=#/lucielle mint=#/mint
// Options via env: VIEWPORT=1280x800, DPR=2, DEVICE="iPhone 13", SETTLE_MS=1500,
//   TWEAKS='{"lightPreset":"depth"}' (device render tweaks, same storage as the light panel)
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";

// Playwright is pre-installed globally in the dev container; resolve it via require (NODE_PATH).
const { chromium, devices } = createRequire(import.meta.url)("playwright");

const [base, ...shots] = process.argv.slice(2);
if (!base || shots.length === 0) {
    console.error("usage: node scripts/screenshot.mjs <baseUrl> <name>=<hash> ...");
    process.exit(2);
}
const outDir = "local-assets/screenshots";
mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const [w, hgt] = (process.env.VIEWPORT ?? "1280x800").split("x").map(Number);
const ctxOpts = process.env.DEVICE ? { ...devices[process.env.DEVICE] } : { viewport: { width: w, height: hgt }, deviceScaleFactor: Number(process.env.DPR ?? 1) };
const context = await browser.newContext(ctxOpts);

for (const spec of shots) {
    const [name, hash] = spec.split("=");
    const page = await context.newPage();
    if (process.env.TWEAKS) {
        await page.addInitScript(t => localStorage.setItem("mv.renderTweaks.v1", t), process.env.TWEAKS);
    }
    const logs = [];
    page.on("console", m => { if (m.type() === "error" || m.type() === "warning") logs.push(`[${m.type()}] ${m.text()}`); });
    page.on("pageerror", e => logs.push(`[pageerror] ${e.message}`));
    const t0 = Date.now();
    await page.goto(base + (hash ?? ""), { waitUntil: "domcontentloaded" });
    await page.waitForFunction(() => document.body.dataset.phase === "fatal"
        || (document.body.dataset.character && document.body.dataset.loading === "false"), null, { timeout: 180000 });
    await page.waitForFunction(() => !document.getElementById("babylonjsLoadingDiv"), null, { timeout: 30000 });
    await page.waitForTimeout(Number(process.env.SETTLE_MS ?? 1500));
    const info = await page.evaluate(() => ({ ...document.body.dataset }));
    const file = `${outDir}/${name}.png`;
    await page.screenshot({ path: file });
    console.log(JSON.stringify({ name, file, seconds: Math.round((Date.now() - t0) / 1000), ...info }));
    for (const l of logs.slice(0, 15)) console.log("   ", l.slice(0, 300));
    await page.close();
}
await browser.close();
