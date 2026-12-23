import assert from "node:assert/strict";
import { test } from "node:test";

import { guessName } from "../src/shared/libraryNames";

const cases: [string, string, string, { character: string; outfit: string }][] = [
    ["Chinese name becomes the English name", "无限大-塔菲.zip", "塔菲/塔菲.pmx", { character: "Taffy", outfit: "Default" }],
    ["the zip name is used when the model file has a plain name", "无限大-狄菈.zip", "model/model.pmx", { character: "Dila", outfit: "Default" }],
    ["the rest of the file name is the outfit", "崩坏3—芽衣—誓予破晓.zip", "芽衣—誓予破晓.pmx", { character: "Mei", outfit: "誓予破晓" }],
    ["the outfit is read from the zip name when the file only has the character", "崩坏3—琪亚娜 咚琪小礼裙.zip", "琪亚娜.pmx", { character: "Kiana", outfit: "咚琪小礼裙" }],
    ["the longest known name wins", "x.zip", "雷电芽衣.pmx", { character: "Mei", outfit: "Default" }],
    ["English names are found in any case", "hi3.zip", "ELYSIA_Miss Pink Elf.pmx", { character: "Elysia", outfit: "Miss Pink Elf" }],
    ["an English name inside a longer word is not a match", "x.zip", "Edenberg.pmx", { character: "Edenberg", outfit: "Default" }],
    ["unknown names are kept, without version and maker tags", "【模型配布】.zip", "【崩坏3】Sushi_Girl ver1.2.pmx", { character: "Sushi Girl", outfit: "Default" }]
];
for (const [name, label, path, want] of cases) {
    test(`guessName: ${name}`, () => assert.deepEqual(guessName(label, path), want));
}
