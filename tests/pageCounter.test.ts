import assert from "node:assert/strict";
import { test } from "node:test";

import { countedPath } from "../src/app/pageCounter";

test("the visit counter never learns what is in the private library", () => {
    assert.equal(countedPath("/app/", "#/hi3kiana/battlesuit"), "/app/#/library");
    assert.equal(countedPath("/app/", "#/anantataffy"), "/app/#/library");
});
