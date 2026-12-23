import assert from "node:assert/strict";
import { test } from "node:test";

import { splitRoots } from "../src/loaders/splitArchive";

test("splitRoots: one model stays one archive", () => {
    assert.deepEqual(splitRoots(["A/a.pmx", "A/tex/1.png"], [{ path: "A/a.pmx", textures: ["tex\\1.png"] }]), [""]);
});

test("splitRoots: a pack with one folder per character is split", () => {
    const files = ["Pack/A/a.pmx", "Pack/A/tex/1.png", "Pack/B/b.pmx", "Pack/B/1.png", "Pack/readme.txt"];
    assert.deepEqual(splitRoots(files, [
        { path: "Pack/A/a.pmx", textures: ["tex/1.png"] },
        { path: "Pack/B/b.pmx", textures: ["1.png"] }
    ]), ["Pack/A/", "Pack/B/"]);
});

test("splitRoots: two outfits in the same folder stay together", () => {
    assert.deepEqual(splitRoots(["A/a.pmx", "A/b.pmx", "A/1.png"], [
        { path: "A/a.pmx", textures: ["1.png"] },
        { path: "A/b.pmx", textures: ["1.png"] }
    ]), [""]);
});

test("splitRoots: folders that share textures outside themselves stay together", () => {
    assert.deepEqual(splitRoots(["A/a.pmx", "B/b.pmx", "tex/1.png"], [
        { path: "A/a.pmx", textures: ["../tex/1.png"] },
        { path: "B/b.pmx", textures: [] }
    ]), [""]);
});

test("splitRoots: a model folder inside another model's folder stays with it", () => {
    assert.deepEqual(splitRoots(["A/a.pmx", "A/weapon/w.pmx", "B/b.pmx"], [
        { path: "A/a.pmx", textures: [] },
        { path: "A/weapon/w.pmx", textures: [] },
        { path: "B/b.pmx", textures: [] }
    ]), ["A/", "B/"]);
});

test("splitRoots: a texture that is missing everywhere does not block the split", () => {
    assert.deepEqual(splitRoots(["A/a.pmx", "B/b.pmx"], [
        { path: "A/a.pmx", textures: ["../gone.png"] },
        { path: "B/b.pmx", textures: [] }
    ]), ["A/", "B/"]);
});
