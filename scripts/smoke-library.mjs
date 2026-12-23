// Browser test of the private model library (SPEC §13) on desktop and iPhone 13: connect, add a
// "whole game" at once, reload, open from a second device, rename, remove. GitHub is played by
// scripts/lib/fakeGithub.mjs and the models are original box figures, so screenshots are harmless.
//
// Two independent parts per device run side by side: "add" (connect, add, reload, gallery) and
// "manage" (a filled library: open on another device, rename, remove).
//
// Usage: npm run smoke:library -- <baseUrl> [screenshotDir]      (ONLY=desktop-add runs one part)
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { zipSync } from "fflate";

import { FakeGithub } from "./lib/fakeGithub.mjs";
import { makePmx, makePng } from "./lib/makePmx.mjs";
import { GithubLibrary } from "../src/loaders/githubLibrary.ts";
import { storeArchive } from "../src/loaders/libraryFiles.ts";

const { chromium, devices } = createRequire(import.meta.url)("playwright");
const [base, shots] = process.argv.slice(2);
if (!base) {
    console.error("usage: node scripts/smoke-library.mjs <baseUrl> [screenshotDir]");
    process.exit(2);
}
if (shots) mkdirSync(shots, { recursive: true });
let failed = 0;
const began = Date.now();
const report = (ok, title, detail = "") => {
    if (!ok) failed++;
    const line = `${ok ? "PASS" : "FAIL"} ${title}: ${detail} [${((Date.now() - began) / 1000).toFixed(0)}s]`;
    console.log(process.env.GITHUB_ACTIONS && !ok ? `::error title=${title}::${line}` : line);
};

const zip = (name, files) => ({ name, mimeType: "application/zip", buffer: Buffer.from(zipSync(files)) });
const figure = rgb => ({ pmx: new Uint8Array(makePmx()), png: new Uint8Array(makePng(rgb)) });
const [taffy, richie, dila] = [figure([240, 150, 90]), figure([110, 170, 240]), figure([170, 120, 220])];
const DOWNLOADS = [
    zip("无限大-塔菲.zip", { "塔菲/塔菲.pmx": taffy.pmx, "塔菲/tex/skin.png": taffy.png, "塔菲/hammer.pmx": new Uint8Array(makePmx({ human: false, textures: [] })) }),
    zip("Ananta pack.zip", {
        "全部/里希/里希.pmx": richie.pmx, "全部/里希/tex/skin.png": richie.png, "全部/狄菈/狄菈.pmx": dila.pmx, "全部/狄菈/tex/skin.png": dila.png
    }),
    { name: "塞默.rar", mimeType: "application/x-rar", buffer: Buffer.from("Rar!") }
];

/** A library that already holds the three figures, filled by the app's own code. */
async function filledGithub() {
    const github = new FakeGithub({ repos: ["model-library-hi3", "model-library-ananta"] });
    const lib = new GithubLibrary("good-key", github.fetch);
    const repo = await lib.openRepo(await lib.login(), "model-library-ananta");
    const ctx = { lib, repo, cache: { get: async () => null, put: async () => undefined } };
    const portrait = `data:image/png;base64,${Buffer.from(richie.png).toString("base64")}`;
    for (const [character, f] of [["Taffy", taffy], ["Richie", richie], ["Dila", dila]]) {
        const data = new Blob([zipSync({ "m/m.pmx": f.pmx, "m/tex/skin.png": f.png })]);
        await storeArchive(ctx, { archive: `seed${character.toLowerCase()}`, data, models: [{ index: 0, file: "m/m.pmx", character, outfit: "Default", portrait }] }, {});
    }
    return github;
}

const proxy = process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: "localhost,127.0.0.1" } : undefined;
const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"], proxy });

async function openDevice(opts, github, errors) {
    const context = await browser.newContext(opts);
    // The fan gallery is not part of this test: an empty answer keeps it quick and offline.
    await context.route("https://phoshco.github.io/**", r => /\.json$/.test(r.request().url()) ? r.fulfill({ json: [], headers: { "access-control-allow-origin": "*" } }) : r.continue());
    await context.route("https://api.github.com/**", async r => {
        const q = r.request(), u = new URL(q.url());
        const res = github.handle(q.method(), u.pathname + u.search, await q.allHeaders(), q.postData());
        await r.fulfill({ status: res.status, headers: { ...res.headers, "access-control-allow-origin": "*" }, body: res.body });
    });
    context.setDefaultTimeout(15000);
    const page = await context.newPage();
    page.on("pageerror", e => errors.push(e.message));
    // The browser itself logs refused requests: the wrong key (401) and the list of a still empty library (404).
    const expected = m => /favicon/.test(m.text()) || (/status of 40[14]/.test(m.text()) && m.location().url.startsWith("https://api.github.com/"));
    page.on("console", m => { if (m.type() === "error" && !expected(m)) errors.push(`${m.text()} ${m.location().url}`); });
    return { context, page };
}
const shown = (page, name) => page.waitForFunction(n => document.body.dataset.character === n && document.body.dataset.loading === "false", name, { timeout: 90000 }).then(() => true, () => false);
const openLibrary = async page => {
    if (!await page.getByRole("region", { name: "My library" }).isVisible()) await page.getByRole("button", { name: "Open model", exact: true }).first().click();
    return page.getByRole("region", { name: "My library" });
};
async function connect(page, key) {
    await (await openLibrary(page)).getByRole("button", { name: "Connect my library" }).click();
    await page.getByRole("textbox", { name: "Library key" }).fill(key);
    await page.getByRole("button", { name: "Connect", exact: true }).click();
}

async function add(name, opts) {
    const errors = [];
    const github = new FakeGithub({ repos: ["model-library-hi3", "model-library-ananta"] });
    const { context, page } = await openDevice(opts, github, errors);
    const shot = async label => { if (shots) await page.screenshot({ path: `${shots}/${name}-${label}.png` }); };

    await page.goto(base, { waitUntil: "domcontentloaded" });
    await page.waitForFunction(() => document.body.dataset.phase === "ready");
    report(github.log.length === 0, `${name}-no-key`, `without a key GitHub is not contacted (${github.log.length} calls)`);

    // Connect: a wrong key explains itself, the right one connects.
    await connect(page, "wrong-key");
    const alert = page.getByRole("alert").filter({ hasText: "GitHub did not accept the key" });
    report(await alert.waitFor({ timeout: 10000 }).then(() => true, () => false), `${name}-wrong-key`, "message shown in the dialog");
    await shot("1-connect");
    await page.getByRole("textbox", { name: "Library key" }).fill("good-key");
    await page.getByRole("button", { name: "Connect", exact: true }).click();
    const section = page.getByRole("region", { name: "My library" });
    report(await section.getByText("Honkai Impact 3rd").waitFor({ timeout: 10000 }).then(() => true, () => false), `${name}-connected`, "both games listed");

    // Add several downloads at once: one zip, one pack with two characters, one .rar that can't be used.
    await page.locator("[data-library-input=files]").setInputFiles(DOWNLOADS);
    const review = page.getByRole("dialog", { name: "Add to my library" });
    await review.waitFor({ timeout: 30000 });
    const names = await review.getByRole("textbox", { name: "Character name" }).evaluateAll(els => els.map(e => e.value));
    const ticks = await review.getByRole("checkbox").evaluateAll(els => els.map(e => e.checked));
    report(names.join() === "Taffy,Taffy,Richie,Dila" || names.join() === "Taffy,Taffy,Dila,Richie", `${name}-names`, names.join(", "));
    report(ticks.filter(Boolean).length === 3, `${name}-prop-unticked`, `${ticks.filter(Boolean).length} of ${ticks.length} ticked (the hammer is not)`);
    report(await review.getByText("Unpack it first").isVisible(), `${name}-rar`, "the .rar is explained");
    report(await review.getByRole("combobox", { name: "Game" }).inputValue() === "Ananta", `${name}-game`, "game recognised");
    await shot("2-review");
    await review.getByRole("button", { name: "Add 3 models" }).click();
    await page.getByText(/Adding to your library, 2 of 3/).waitFor({ timeout: 60000 }).catch(() => undefined);
    await shot("3-adding");
    report(await shown(page, "Taffy"), `${name}-added`, "the first new character is shown when done");
    report(await page.evaluate(() => document.body.dataset.missingTextures) === "0", `${name}-textures`, "no missing textures");
    if (shots) await page.waitForTimeout(2500); // the outline follows a moment after the model
    await shot("4-shown");

    // The next visit: still connected, tab with pictures, opening costs no download.
    github.log.length = 0;
    await page.reload({ waitUntil: "domcontentloaded" });
    report(await shown(page, "Taffy"), `${name}-link`, `the link reopens the model after a reload (${new URL(page.url()).hash})`);
    report(!github.log.some(l => l.includes("/git/blobs/")), `${name}-kept`, "models and pictures come from this device");
    await page.getByRole("button", { name: "Fan gallery" }).click();
    const gallery = page.getByRole("dialog", { name: "Fan gallery" });
    await gallery.getByRole("tab", { name: "Ananta" }).click();
    const cards = await gallery.locator("button[aria-current]").evaluateAll(els => els.map(e => [e.getAttribute("aria-label"), !!e.querySelector("img")?.naturalWidth]));
    report(cards.length === 3 && cards.every(c => c[1]), `${name}-gallery`, cards.map(c => `${c[0]}${c[1] ? "" : " (no picture)"}`).join(", "));
    await page.waitForTimeout(400);
    await shot("5-gallery");
    report(errors.length === 0, `${name}-add-errors`, errors.length ? errors.slice(0, 3).join(" | ").slice(0, 400) : "no page errors");
    await context.close();
}

async function manage(name, opts) {
    const errors = [];
    const github = await filledGithub();
    // A device that has never seen this library: files come from GitHub.
    const { context, page } = await openDevice(opts, github, errors);
    await page.goto(base, { waitUntil: "domcontentloaded" });
    await page.waitForFunction(() => document.body.dataset.phase === "ready");
    await connect(page, "good-key");
    await page.getByRole("region", { name: "My library" }).getByText("3 models").waitFor();
    await page.goto(base + "#/anantataffy");
    report(await shown(page, "Taffy"), `${name}-second-device`, "a model added elsewhere opens here");

    // Rename puts the model under the other character as an outfit.
    const lib = await openLibrary(page);
    await lib.getByRole("textbox", { name: "Character name" }).fill("Dila");
    await lib.getByRole("textbox", { name: "Outfit name" }).fill("Party");
    await lib.getByRole("button", { name: "Save name" }).click();
    report(await shown(page, "Dila"), `${name}-rename`, "renamed model is shown under its new name");
    report(await page.getByRole("group", { name: "Outfits" }).getByRole("button").count() === 2, `${name}-outfits`, "two outfits after the rename");

    // Remove deletes the file from the library.
    const before = [...github.files("model-library-ananta").keys()].filter(p => p.startsWith("models/")).length;
    page.once("dialog", d => d.accept());
    await (await openLibrary(page)).getByRole("button", { name: "Remove from library" }).click();
    await page.getByText(/was removed from the library/).waitFor({ timeout: 15000 }).catch(() => undefined);
    const after = [...github.files("model-library-ananta").keys()].filter(p => p.startsWith("models/")).length;
    report(after === before - 1, `${name}-remove`, `stored files ${before} → ${after}`);

    report(errors.length === 0, `${name}-manage-errors`, errors.length ? errors.slice(0, 3).join(" | ").slice(0, 400) : "no page errors");
    await context.close();
}

// Sharp phone pixels only matter for screenshots; without them the software renderer is much quicker.
const phone = { ...devices["iPhone 13"], ...(shots ? {} : { deviceScaleFactor: 1 }) };
const parts = [["desktop", { viewport: { width: 1280, height: 800 } }], ["iphone", phone]]
    .flatMap(([name, opts]) => [["add", add], ["manage", manage]].map(([part, fn]) => ({ id: `${name}-${part}`, run: () => fn(name, opts) })))
    .filter(p => !process.env.ONLY || p.id === process.env.ONLY);
await Promise.all(parts.map(p => p.run().catch(err => report(false, `${p.id}-stopped`, String(err.message).split("\n").slice(0, 4).join(" ")))));
await browser.close();
console.log(failed ? `${failed} check(s) failed` : "all checks passed");
process.exitCode = failed ? 1 : 0;
