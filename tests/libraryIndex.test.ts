import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { test } from "node:test";

import { isLibraryLink, linkName } from "../src/shared/librarySetup";
import { toSlug } from "../src/shared/slug";
import type { LibraryModel } from "../src/shared/libraryIndex";
import { EMPTY_INDEX, gitBlobSha, libraryCharacters, mergeModels, parseIndex, removeModels } from "../src/shared/libraryIndex";

const model = (over: Partial<LibraryModel> = {}): LibraryModel => ({
    id: "aaaa:0", character: "Taffy", outfit: "Default", added: 1, archive: "aaaa", parts: ["1".repeat(40)], size: 10,
    file: "T/t.pmx", portrait: "2".repeat(40), ...over
});

test("parseIndex: keeps good models and drops broken ones", () => {
    const text = JSON.stringify({ version: 1, models: [model(), { id: 5 }, model({ id: "b:0", parts: [] })] });
    assert.deepEqual(parseIndex(text), { version: 1, models: [model()] });
});

test("parseIndex: an unreadable or newer file is an error, never an empty library", () => {
    assert.throws(() => parseIndex("not json"), /could not be read/);
    assert.throws(() => parseIndex(JSON.stringify({ version: 2, models: [] })), /newer version/);
});

test("mergeModels: adds new models and replaces one with the same id", () => {
    const a = { ...EMPTY_INDEX, models: [model()] };
    const merged = mergeModels(a, [model({ outfit: "Old" }), model({ id: "b:0" })]);
    assert.deepEqual(merged.models.map(m => [m.id, m.outfit]), [["aaaa:0", "Old"], ["b:0", "Default"]]);
});

test("removeModels: reports the archives nothing uses any more", () => {
    const idx = { version: 1 as const, models: [model(), model({ id: "aaaa:1" }), model({ id: "bbbb:0", archive: "bbbb" })] };
    assert.deepEqual(removeModels(idx, ["aaaa:0", "bbbb:0"]), { index: { version: 1, models: [model({ id: "aaaa:1" })] }, unusedArchives: ["bbbb"] });
});

test("libraryCharacters: outfits of one character are grouped, newest character has the highest id", () => {
    const chars = libraryCharacters("Ananta", { version: 1, models: [
        model({ id: "a:0", added: 1 }), model({ id: "b:0", archive: "b", added: 2, character: "Dila" }), model({ id: "c:0", archive: "c", added: 3 })
    ] }, { ["2".repeat(40)]: "data:pic" });
    assert.deepEqual(chars.map(c => [c.key, c.outfits.map(o => o.label)]), [["Ananta/Taffy", ["Default", "Default (2)"]], ["Ananta/Dila", ["Default"]]]);
    assert.ok(chars[1]!.base.id > chars[0]!.base.id);
    assert.equal(chars[0]!.base.image, "data:pic");
    assert.equal(chars[0]!.base.directory, "library:Ananta/a:0");
});

test("linkName: a library character's link cannot open a gallery character of the same name", () => {
    const [kiana] = libraryCharacters("HI3", { version: 1, models: [model({ character: "Kiana" })] }, {});
    assert.equal(toSlug(linkName(kiana!)), "hi3kiana");
    assert.ok(kiana!.aliases.some(a => toSlug(a) === "hi3kiana"));
    assert.equal(linkName({ ...kiana!, key: "HNA/Kiana", game: "HNA" }), "Kiana");
});

test("isLibraryLink: only links made for library characters", () => {
    assert.deepEqual(["hi3kiana", "HI3-Kiana", "anantataffy", "kiana", ""].map(isLibraryLink), [true, true, true, false, false]);
});

test("gitBlobSha: same id as git", async () => {
    const text = "สวัสดี data:image/webp;base64,AAAA\n";
    const git = execFileSync("git", ["hash-object", "--stdin"], { input: text, encoding: "utf8" }).trim();
    assert.equal(await gitBlobSha(new TextEncoder().encode(text)), git);
});
