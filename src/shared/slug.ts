/** Slug & label helpers. Normalisation mirrors upstream sceneBuilder.utils.ts:2-16. */

export function decodePathItem(str: string): string {
    try {
        return decodeURIComponent(str);
    } catch {
        return str.replace(/%20/gi, " ");
    }
}

/** Lower-case, keep only a–z, 0–9 and spaces (upstream `normalize`). */
export function normalize(str: string): string {
    return decodePathItem(str).toLowerCase().replace(/[^a-z0-9 ]/g, "");
}

/** URL slug: "Kaedehara Kazuha" → "kaedeharakazuha", "Dr. Ratio" → "drratio". */
export function toSlug(str: string): string {
    return normalize(str).replace(/ +/g, "");
}

/**
 * Display label of a skin, derived from its folder name (SPEC §4.3):
 * "Mint_swimsuit" → "Swimsuit", "Skin1" → "Skin 1", "Acheron - Red Form" → "Red Form",
 * "HuTaoCherriesSnow" → "Cherries Snow", "Nanally_Fashion_1_MMD" → "Fashion 1".
 * Labels equal to the character name become "Alt". Non-Latin names are kept as written.
 */
export function skinLabelFromDirectory(directory: string, characterName: string): string {
    const last = directory.split("/").filter(Boolean).pop() ?? directory;
    const esc = (x: string): string => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const same = (a: string, b: string): boolean => a.replace(/[\s_-]+/g, "").toLowerCase() === b.replace(/[\s_-]+/g, "").toLowerCase();
    if (same(last, characterName)) return "Alt";

    const words = characterName.split(/\s+/).filter(Boolean);
    const prefixes = [characterName, words.join(""), words[0] ?? "", words[words.length - 1] ?? ""].filter(p => p.length > 1);
    let label = last;
    for (const p of prefixes) {
        const withSep = new RegExp("^" + esc(p) + "\\s*[-_ ]\\s*", "i");
        const glued = new RegExp("^" + esc(p) + "(?=[A-Z])");
        if (withSep.test(label)) { label = label.replace(withSep, ""); break; }
        if (glued.test(label)) { label = label.replace(glued, ""); break; }
    }
    if (!/^[\x20-\x7e]+$/.test(label)) return label.replace(/^[_\s-]+/, "").trim() || last;

    const tokens = label
        .replace(/([a-z])([A-Z])/g, "$1 $2")      // CherriesSnow → Cherries Snow
        .replace(/[_-]+/g, " ")
        .split(/\s+/)
        .filter(t => t && !/^mmd$/i.test(t) && !/^v\d+$/i.test(t)); // drop "MMD", "v2" tags
    label = tokens.join(" ").replace(/([a-z])(\d+)$/i, "$1 $2").trim();
    if (!label || same(label, characterName)) return "Alt";
    return label.replace(/\b[a-z]/g, c => c.toUpperCase());
}
