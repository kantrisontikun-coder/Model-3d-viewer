/**
 * Name guessing for imported library models (SPEC §13): downloads are named in Chinese
 * ("无限大-塔菲.zip"), the UI is English. Guesses are only a starting point; the import dialog
 * lets the owner correct them.
 */
type NameList = readonly (readonly [zh: string, en: string])[];

/** Official distribution names (aplaybox, 2026-12); 林檎 and 班茜 as romanised by community lists. */
const ANANTA: NameList = [
    ["塔菲", "Taffy"], ["里希", "Richie"], ["梅卡尼卡", "Mechanika"], ["梅卡妮卡", "Mechanika"], ["狄菈", "Dila"], ["爱琳", "Aileen"],
    ["班茜", "Bansy"], ["塞默", "Seymour"], ["赛默", "Seymour"], ["莱卡娅", "Lykaia"], ["林檎", "Ringo"], ["队长", "Captain"]
];

const HI3: NameList = [
    ["琪亚娜", "Kiana"], ["雷电芽衣", "Mei"], ["芽衣", "Mei"], ["布洛妮娅", "Bronya"], ["德丽莎", "Theresa"], ["姬子", "Himeko"],
    ["丽塔", "Rita"], ["幽兰黛尔", "Durandal"], ["希儿", "Seele"], ["符华", "Fu Hua"], ["八重樱", "Yae Sakura"], ["卡莲", "Kallen"],
    ["爱莉希雅", "Elysia"], ["阿波尼亚", "Aponia"], ["伊甸", "Eden"], ["维尔薇", "Vill-V"], ["格蕾修", "Griseo"], ["梅比乌斯", "Mobius"],
    ["帕朵菲莉丝", "Pardofelis"], ["帕朵", "Pardofelis"], ["千劫", "Kalpas"], ["科斯魔", "Kosma"], ["凯文", "Kevin"], ["李素裳", "Li Sushang"],
    ["爱酱", "Ai-Chan"], ["菲谢尔", "Fischl"], ["明日香", "Asuka"], ["普罗米修斯", "Prometheus"], ["卡萝尔", "Carole"], ["苏莎娜", "Susannah"],
    ["萝莎莉娅", "Rozaliya"], ["莉莉娅", "Liliya"], ["西琳", "Sirin"], ["塞西莉亚", "Cecilia"], ["齐格飞", "Siegfried"], ["奥托", "Otto"],
    ["薇塔", "Vita"], ["赫丽娅", "Helia"], ["科拉莉", "Coralie"], ["瑟莉姆", "Thelema"], ["松雀", "Songque"]
];

const NAMES: NameList = [...ANANTA, ...HI3];

/** Longest first, so "雷电芽衣" is found before "芽衣". English names match too. */
const LOOKUP = [...NAMES, ...[...new Set(NAMES.map(n => n[1]))].map(en => [en, en] as const)].sort((a, b) => b[0].length - a[0].length);

const isLetter = (c: string | undefined): boolean => c !== undefined && /[a-z]/i.test(c);

/** Finds a known character name; a Latin name must be its own word ("Eden", not "Edenberg"). */
function findName(text: string): { en: string; start: number; end: number } | null {
    const lower = text.toLowerCase();
    for (const [word, en] of LOOKUP) {
        for (let i = lower.indexOf(word.toLowerCase()); i >= 0; i = lower.indexOf(word.toLowerCase(), i + 1)) {
            const end = i + word.length;
            const next = text[end];
            // "KianaSwimsuit": a capital after a lower-case letter also starts a new word.
            const newWord = !isLetter(next) || (/[A-Z]/.test(next ?? "") && /[a-z]/.test(text[end - 1] ?? ""));
            if (!isLetter(word[0]) || (!isLetter(text[i - 1]) && newWord)) return { en, start: i, end };
        }
    }
    return null;
}

/** Drops the extension, bracketed tags, game names, version and "MMD/model download" words. */
function clean(name: string): string {
    return name
        .replace(/\.(zip|pmx|pmd|bpmx|vrm)$/i, "")
        .replace(/【[^】]*】|\[[^\]]*\]|（[^）]*）/g, " ")
        .replace(/无限大|無限大|崩坏[3三]|崩壊3rd|模型配布|模型|配布/g, " ")
        .replace(/(^|[\s_-])(mmd|pmx|ananta|hi3|honkai impact 3(rd)?|model|v(er)?\.?\s?\d+(\.\d+)*)(?=$|[\s_-])/gi, " ")
        .replace(/[_\s]+/g, " ")
        .replace(/^[\s\-—–·.・|]+|[\s\-—–·.・|]+$/g, "");
}

/** The library game a download belongs to, from the game's name or a known character; null = no idea. */
export function guessGame(archiveLabel: string, modelPath: string): "HI3" | "Ananta" | null {
    const text = `${modelPath}/${archiveLabel}`;
    if (/无限大|無限大|ananta/i.test(text)) return "Ananta";
    if (/崩坏[3三]|崩壊3|hi3|honkai impact/i.test(text)) return "HI3";
    const { character } = guessName(archiveLabel, modelPath);
    if (ANANTA.some(n => n[1] === character)) return "Ananta";
    return HI3.some(n => n[1] === character) ? "HI3" : null;
}

export interface GuessedName {
    character: string;
    outfit: string;
}

/** Guesses character and outfit from the download's name and the model's path inside it. */
export function guessName(archiveLabel: string, modelPath: string): GuessedName {
    const parts = modelPath.split("/");
    const sources = [parts.pop() ?? "", parts.pop() ?? "", archiveLabel].map(clean);
    const without = (text: string, at: { start: number; end: number }): string => clean(text.slice(0, at.start) + " " + text.slice(at.end));

    let character = "";
    for (const text of sources) {
        const hit = findName(text);
        if (!hit) continue;
        if (character && hit.en !== character) continue;
        character = hit.en;
        const rest = without(text, hit);
        if (rest) return { character, outfit: rest };
    }
    if (!character) return { character: sources.find(Boolean) || "Model", outfit: "Default" };
    // The name came from the folder or the download only: the file's own name tells the variant apart.
    const own = sources[0] ?? "";
    return { character, outfit: own && !findName(own) ? own : "Default" };
}
