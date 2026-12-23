import assert from "node:assert/strict";
import { test } from "node:test";

// @ts-expect-error reason: plain JS test helper without type declarations
import { FakeGithub } from "../scripts/lib/fakeGithub.mjs";
import { GithubLibrary } from "../src/loaders/githubLibrary";
import type { BlobCache } from "../src/loaders/libraryFiles";
import { downloadArchive, loadPortraits, removeFromLibrary, renameInLibrary, storeArchive } from "../src/loaders/libraryFiles";

const REPO = "model-library-ananta";
const bytes = Uint8Array.from({ length: 25 }, (_, i) => i);
const memoryCache = (): BlobCache & { map: Map<string, Uint8Array> } => {
    const map = new Map<string, Uint8Array>();
    return { map, get: async sha => map.get(sha) ?? null, put: async (sha, b) => { map.set(sha, b); } };
};
async function setup(): Promise<{ gh: FakeGithub; ctx: { lib: GithubLibrary; repo: { path: string; branch: string }; cache: ReturnType<typeof memoryCache> } }> {
    const gh = new FakeGithub({ repos: [REPO] });
    const lib = new GithubLibrary("good-key", gh.fetch, async () => undefined);
    return { gh, ctx: { lib, repo: (await lib.openRepo("owner", REPO))!, cache: memoryCache() } };
}
const taffy = { index: 0, file: "塔菲/塔菲.pmx", character: "Taffy", outfit: "Default", portrait: "data:image/webp;base64,AAAA" };
const store = (ctx: Awaited<ReturnType<typeof setup>>["ctx"], models = [taffy], onProgress?: (f: number) => void) =>
    storeArchive(ctx, { archive: "00aa", data: new Blob([bytes]), models }, { partSize: 10, now: 5, ...(onProgress ? { onProgress } : {}) });

test("store: a big file goes up in parts and comes back whole on another device", async () => {
    const { gh, ctx } = await setup();
    const seen: number[] = [];
    const index = await store(ctx, [taffy], f => { seen.push(f); });
    assert.deepEqual([...gh.files(REPO).keys()].filter((p: string) => p.startsWith("models/")), ["models/00aa/01.part", "models/00aa/02.part", "models/00aa/03.part"]);
    assert.deepEqual(seen, [0.4, 0.8, 1]);
    const other = { ...ctx, cache: memoryCache() };
    assert.deepEqual(await downloadArchive(other, index.models[0]!), bytes);
    assert.deepEqual(await loadPortraits(other, index), { [index.models[0]!.portrait]: taffy.portrait });
});

test("download: the second time comes from this device, not from GitHub", async () => {
    const { gh, ctx } = await setup();
    const index = await store(ctx);
    const other = { ...ctx, cache: memoryCache() };
    await downloadArchive(other, index.models[0]!);
    gh.log.length = 0;
    assert.deepEqual(await downloadArchive(other, index.models[0]!), bytes);
    assert.deepEqual(gh.log, []);
});

test("store: the device that added a model does not download it again", async () => {
    const { gh, ctx } = await setup();
    const index = await store(ctx);
    gh.log.length = 0;
    await downloadArchive(ctx, index.models[0]!);
    assert.deepEqual(gh.log, []);
});

test("store: adding the same download again only updates the names", async () => {
    const { gh, ctx } = await setup();
    await store(ctx);
    gh.log.length = 0;
    const index = await store(ctx, [{ ...taffy, outfit: "Old design" }]);
    assert.deepEqual(index.models.map(m => [m.id, m.outfit]), [["00aa:0", "Old design"]]);
    assert.equal(gh.log.some((l: string) => l.startsWith("POST") && l.endsWith("/git/blobs")), false);
});

test("download: a file that comes back incomplete is an error, not a broken model", async () => {
    const { ctx } = await setup();
    const index = await store(ctx);
    await assert.rejects(downloadArchive({ ...ctx, cache: memoryCache() }, { ...index.models[0]!, size: 99 }), /incomplete/);
});

test("remove: files stay while another outfit still uses them", async () => {
    const { gh, ctx } = await setup();
    await store(ctx, [taffy, { ...taffy, index: 1, outfit: "Alt" }]);
    const parts = (): number => [...gh.files(REPO).keys()].filter((p: string) => p.startsWith("models/")).length;
    await removeFromLibrary(ctx, ["00aa:0"]);
    assert.equal(parts(), 3);
    const index = await removeFromLibrary(ctx, ["00aa:1"]);
    assert.equal(parts(), 0);
    assert.deepEqual(index.models, []);
    assert.deepEqual([...gh.files(REPO).keys()].sort(), ["README.md", "library.json"]);
});

test("rename: keeps the files and only touches the names", async () => {
    const { gh, ctx } = await setup();
    await store(ctx);
    gh.log.length = 0;
    const index = await renameInLibrary(ctx, "00aa:0", { character: " Dila ", outfit: "" });
    assert.deepEqual(index.models.map(m => [m.id, m.character, m.outfit]), [["00aa:0", "Dila", "Default"]]);
    assert.equal(gh.files(REPO).has("models/00aa/01.part"), true);
});

test("rename: a model removed on another device meanwhile does not come back", async () => {
    const { ctx } = await setup();
    await store(ctx);
    await removeFromLibrary(ctx, ["00aa:0"]);
    await assert.rejects(renameInLibrary(ctx, "00aa:0", { character: "Dila", outfit: "" }), /not in the library any more/);
    assert.deepEqual((await ctx.lib.readIndex(ctx.repo)).models, []);
});
