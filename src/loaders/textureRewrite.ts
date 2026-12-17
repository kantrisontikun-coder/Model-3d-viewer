import type { TextureRewriteRule } from "./overrides";

/**
 * Applies explicit per-model rewrite rules to one PMX texture path (SPEC §2.2).
 * PMX paths use "\" on Windows; babylon-mmd normalises them, we do the same first.
 * The first matching rule wins. No guessing: an unmatched path is returned unchanged.
 */
export function rewriteTexturePath(path: string, rules: readonly TextureRewriteRule[]): string {
    const p = path.replace(/\\/g, "/");
    for (const r of rules) {
        const from = r.from.replace(/\\/g, "/");
        switch (r.match) {
            case "exact":
                if (p === from) return r.to;
                break;
            case "exact-ignore-case":
                if (p.toLowerCase() === from.toLowerCase()) return r.to;
                break;
            case "prefix":
                if (p.startsWith(from)) return r.to + p.slice(from.length);
                break;
            case "prefix-ignore-case":
                if (p.toLowerCase().startsWith(from.toLowerCase())) return r.to + p.slice(from.length);
                break;
        }
    }
    return path;
}
