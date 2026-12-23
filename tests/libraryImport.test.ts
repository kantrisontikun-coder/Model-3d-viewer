import assert from "node:assert/strict";
import { test } from "node:test";
import { strToU8, zipSync } from "fflate";

// @ts-expect-error reason: plain JS test helper without type declarations
import { makePmx, makePng } from "../scripts/lib/makePmx.mjs";
import { filesFromZip } from "../src/loaders/zipFiles";
import { scanForLibrary } from "../src/loaders/libraryImport";

const pmx = (o?: object): Uint8Array => new Uint8Array(makePmx(o));
const png = new Uint8Array(makePng([200, 120, 80]));
const zipFile = (name: string, files: Record<string, Uint8Array>): File => new File([zipSync(files) as BlobPart], name);
const names = (r: Awaited<ReturnType<typeof scanForLibrary>>): string[] => r.candidates.map(c => `${c.character}/${c.outfit}${c.isCharacter ? "" : " (prop)"}`);

test("scan: several downloads at once, each becomes one entry", async () => {
    const r = await scanForLibrary([
        zipFile("无限大-塔菲.zip", { "塔菲/塔菲.pmx": pmx(), "塔菲/tex/skin.png": png }),
        zipFile("无限大-狄菈.zip", { "狄菈/狄菈.pmx": pmx(), "狄菈/tex/skin.png": png })
    ]);
    assert.deepEqual(names(r), ["Taffy/Default", "Dila/Default"]);
    assert.equal(r.game, "Ananta");
    assert.deepEqual(r.problems, []);
});

test("scan: a weapon in the download is marked as a prop", async () => {
    const r = await scanForLibrary([zipFile("崩坏3—琪亚娜.zip", { "k/琪亚娜.pmx": pmx(), "k/tex/skin.png": png, "k/sword.pmx": pmx({ human: false, textures: [] }) })]);
    assert.deepEqual(names(r), ["Kiana/Default", "Kiana/sword (prop)"]);
    assert.equal(r.candidates[0]!.archive, r.candidates[1]!.archive);
    assert.equal(r.game, "HI3");
});

test("scan: a whole-game pack is split, and each part opens on its own", async () => {
    const r = await scanForLibrary([zipFile("pack.zip", {
        "全部/塔菲/塔菲.pmx": pmx(), "全部/塔菲/tex/skin.png": png, "全部/里希/里希.pmx": pmx(), "全部/里希/tex/skin.png": png
    })]);
    assert.deepEqual(names(r).sort(), ["Richie/Default", "Taffy/Default"]);
    const taffy = r.candidates.find(c => c.character === "Taffy")!;
    const set = await filesFromZip("x", new Uint8Array(await taffy.archive.data.arrayBuffer()));
    assert.deepEqual(set.files.map(f => f.webkitRelativePath).sort(), ["塔菲/tex/skin.png", "塔菲/塔菲.pmx"]);
    assert.equal(set.models[0]!.path, taffy.file);
});

test("scan: zips inside a zip are opened too", async () => {
    const inner = zipSync({ "里希/里希.pmx": pmx(), "里希/tex/skin.png": png });
    const r = await scanForLibrary([zipFile("version 7.1.zip", { "a/里希.zip": inner, "readme.txt": strToU8("hi") })]);
    assert.deepEqual(names(r), ["Richie/Default"]);
});

test("scan: an unpacked folder works like a zip", async () => {
    const at = (path: string, data: Uint8Array): File => Object.defineProperty(new File([data as BlobPart], path.split("/").pop()!), "webkitRelativePath", { value: path });
    const r = await scanForLibrary([at("ananta/塔菲/塔菲.pmx", pmx()), at("ananta/塔菲/tex/skin.png", png), at("ananta/other/video.mp4", png)]);
    assert.deepEqual(names(r), ["Taffy/Default"]);
    const set = await filesFromZip("x", new Uint8Array(await r.candidates[0]!.archive.data.arrayBuffer()));
    assert.deepEqual(set.files.map(f => f.webkitRelativePath).sort(), ["塔菲/tex/skin.png", "塔菲/塔菲.pmx"]);
});

test("scan: files it cannot use are listed with what to do", async () => {
    const r = await scanForLibrary([new File(["x"], "a.rar"), new File(["x"], "b.7z"), new File(["not a zip"], "c.zip"), zipFile("d.zip", { "readme.txt": strToU8("hi") })]);
    assert.deepEqual(r.candidates, []);
    assert.deepEqual(r.problems.map(p => p.name), ["a.rar", "b.7z", "c.zip", "d.zip"]);
    assert.match(r.problems[0]!.reason, /unpack/i);
    assert.match(r.problems[3]!.reason, /no model/i);
});

test("scan: the same download always gets the same archive id", async () => {
    const make = (): File => zipFile("t.zip", { "塔菲.pmx": pmx(), "tex/skin.png": png });
    const bytes = await make().arrayBuffer();
    const [a, b] = await Promise.all([scanForLibrary([new File([bytes], "a.zip")]), scanForLibrary([new File([bytes], "b.zip")])]);
    assert.equal(a.candidates[0]!.archive.id, b.candidates[0]!.archive.id);
    assert.match(a.candidates[0]!.archive.id, /^[0-9a-f]{16}$/);
});
