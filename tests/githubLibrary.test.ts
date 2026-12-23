import assert from "node:assert/strict";
import { test } from "node:test";

// @ts-expect-error reason: plain JS test helper without type declarations
import { FakeGithub } from "../scripts/lib/fakeGithub.mjs";
import { GithubLibrary, LibraryKeyError } from "../src/loaders/githubLibrary";
import type { LibraryModel } from "../src/shared/libraryIndex";
import { mergeModels } from "../src/shared/libraryIndex";

const REPO = "model-library-ananta";
const setup = (key = "good-key"): { gh: FakeGithub; lib: GithubLibrary; waits: number[] } => {
    const gh = new FakeGithub({ repos: [REPO] });
    const waits: number[] = [];
    const lib = new GithubLibrary(key, gh.fetch, async ms => { waits.push(ms); });
    return { gh, lib, waits };
};
const model = (id: string, sha: string): LibraryModel => ({ id, character: "Taffy", outfit: "Default", added: 1, archive: id.split(":")[0]!, parts: [sha], size: 3, file: "t.pmx", portrait: "" });

test("a wrong or expired key is reported as a key problem", async () => {
    const { lib } = setup("bad-key");
    await assert.rejects(lib.login(), LibraryKeyError);
});

test("a repo the key cannot see is null, not an error", async () => {
    const { lib } = setup();
    assert.equal(await lib.openRepo("owner", "model-library-hi3"), null);
    assert.deepEqual(await lib.openRepo("owner", REPO), { path: `owner/${REPO}`, branch: "main" });
});

test("a new repo without a list is an empty library", async () => {
    const { lib } = setup();
    const repo = (await lib.openRepo("owner", REPO))!;
    assert.deepEqual(await lib.readIndex(repo), { version: 1, models: [] });
});

test("an uploaded file comes back byte for byte, with progress", async () => {
    const { lib } = setup();
    const repo = (await lib.openRepo("owner", REPO))!;
    const bytes = Uint8Array.from({ length: 100_001 }, (_, i) => (i * 31) % 256);
    const sha = await lib.writeBlob(repo, bytes);
    let seen = 0;
    assert.deepEqual(await lib.readBlob(repo, sha, n => { seen += n; }), bytes);
    assert.equal(seen, bytes.length);
});

test("saving adds the files and the list in one step", async () => {
    const { gh, lib } = setup();
    const repo = (await lib.openRepo("owner", REPO))!;
    const sha = await lib.writeBlob(repo, new Uint8Array([1, 2, 3]));
    const saved = await lib.save(repo, "Add Taffy", idx => ({
        index: mergeModels(idx, [model("a:0", sha)]),
        files: [{ path: "models/a/01.part", sha }, { path: "portraits/x.txt", content: "data:pic" }]
    }));
    assert.equal(saved.models.length, 1);
    assert.deepEqual([...gh.files(REPO).keys()].sort(), ["README.md", "library.json", "models/a/01.part", "portraits/x.txt"]);
    assert.deepEqual(await lib.readIndex(repo), saved);
});

test("two devices saving at once: both changes are kept", async () => {
    const { gh, lib } = setup();
    const repo = (await lib.openRepo("owner", REPO))!;
    const sha = await lib.writeBlob(repo, new Uint8Array([1]));
    gh.beforeUpdate = () => gh.put(REPO, { "library.json": JSON.stringify({ version: 1, models: [model("other:0", sha)] }) });
    await lib.save(repo, "Add Taffy", idx => ({ index: mergeModels(idx, [model("a:0", sha)]), files: [] }));
    assert.deepEqual((await lib.readIndex(repo)).models.map(m => m.id), ["other:0", "a:0"]);
});

test("removing deletes the file from the library", async () => {
    const { gh, lib } = setup();
    const repo = (await lib.openRepo("owner", REPO))!;
    const sha = await lib.writeBlob(repo, new Uint8Array([1]));
    await lib.save(repo, "Add", idx => ({ index: mergeModels(idx, [model("a:0", sha)]), files: [{ path: "models/a/01.part", sha }] }));
    await lib.save(repo, "Remove", () => ({ index: { version: 1, models: [] }, files: [{ path: "models/a/01.part", sha: null }] }));
    assert.equal(gh.files(REPO).has("models/a/01.part"), false);
});

test("a dropped connection is tried again", async () => {
    const { gh, lib, waits } = setup();
    gh.failures.push({ match: /GET \/user/, network: true });
    assert.equal(await lib.login(), "owner");
    assert.equal(waits.length, 1);
});

test("when GitHub asks to slow down, it waits as long as asked", async () => {
    const { gh, lib, waits } = setup();
    gh.failures.push({ match: /GET \/user/, status: 403, headers: { "retry-after": "7" } });
    assert.equal(await lib.login(), "owner");
    assert.deepEqual(waits, [7000]);
});

test("a key that may only read says so when saving", async () => {
    const { gh, lib } = setup();
    const repo = (await lib.openRepo("owner", REPO))!;
    gh.failures.push({ match: /POST .*blobs/, status: 403, message: "Resource not accessible by personal access token" });
    await assert.rejects(lib.writeBlob(repo, new Uint8Array([1])), /read and write/i);
});
