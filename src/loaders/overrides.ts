import { sanitizeSettings } from "../shared/renderSettings";
import type { RenderSettings } from "../shared/renderSettings";

/** `public/overrides.json` — per-character fixes (SPEC §2.2). */
export type RewriteMatch = "prefix" | "prefix-ignore-case" | "exact" | "exact-ignore-case";

export interface TextureRewriteRule {
    from: string;
    to: string;
    match: RewriteMatch;
}

export interface ModelOverride {
    textureRewrite: TextureRewriteRule[];
    render: Partial<RenderSettings>;
    skinName?: string;
}

export interface Overrides {
    /** Keyed by upstream model directory. */
    models: Map<string, ModelOverride>;
    /** Keyed by "<game>/<name>". */
    aliases: Map<string, string[]>;
    hidden: Set<string>;
    warnings: string[];
}

const MATCHES: readonly RewriteMatch[] = ["prefix", "prefix-ignore-case", "exact", "exact-ignore-case"];

export function emptyOverrides(): Overrides {
    return { models: new Map(), aliases: new Map(), hidden: new Set(), warnings: [] };
}

/** Validates raw JSON; bad parts are skipped with a warning (never throws). */
export function parseOverrides(raw: unknown): Overrides {
    const out = emptyOverrides();
    const warn = (m: string): void => { out.warnings.push(m); };
    if (typeof raw !== "object" || raw === null) {
        warn("overrides.json: root must be an object");
        return out;
    }
    const root = raw as Record<string, unknown>;
    if (root.version !== 1) warn("overrides.json: version must be 1");

    const models = root.models;
    if (models !== undefined) {
        if (typeof models !== "object" || models === null || Array.isArray(models)) {
            warn("overrides.json: models must be an object");
        } else {
            for (const [dir, value] of Object.entries(models)) {
                const where = `models["${dir}"]`;
                if (typeof value !== "object" || value === null) { warn(`${where}: must be an object`); continue; }
                const v = value as Record<string, unknown>;
                const rules: TextureRewriteRule[] = [];
                if (v.textureRewrite !== undefined) {
                    if (!Array.isArray(v.textureRewrite)) {
                        warn(`${where}.textureRewrite: must be a list`);
                    } else {
                        v.textureRewrite.forEach((r: unknown, i: number) => {
                            const rr = r as Record<string, unknown> | null;
                            if (!rr || typeof rr.from !== "string" || typeof rr.to !== "string" || !MATCHES.includes(rr.match as RewriteMatch)) {
                                warn(`${where}.textureRewrite[${i}]: needs from, to and match (${MATCHES.join(" | ")})`);
                                return;
                            }
                            rules.push({ from: rr.from, to: rr.to, match: rr.match as RewriteMatch });
                        });
                    }
                }
                const render = v.render === undefined ? {} : sanitizeSettings(v.render, warn, `${where}.render`);
                const entry: ModelOverride = { textureRewrite: rules, render };
                if (typeof v.skinName === "string" && v.skinName.trim()) entry.skinName = v.skinName.trim();
                out.models.set(dir, entry);
            }
        }
    }

    const characters = root.characters;
    if (characters !== undefined && typeof characters === "object" && characters !== null) {
        for (const [key, value] of Object.entries(characters)) {
            const aliases = (value as { aliases?: unknown } | null)?.aliases;
            if (Array.isArray(aliases) && aliases.every(a => typeof a === "string")) {
                out.aliases.set(key, aliases as string[]);
            } else {
                warn(`characters["${key}"]: aliases must be a list of strings`);
            }
        }
    }

    if (Array.isArray(root.hidden)) {
        for (const h of root.hidden) if (typeof h === "string") out.hidden.add(h);
    }
    return out;
}

/** Loads `overrides.json` shipped with the site. A missing/invalid file only produces warnings. */
export async function fetchOverrides(url: string): Promise<Overrides> {
    try {
        const res = await fetch(url, { cache: "no-cache" });
        if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
        return parseOverrides(await res.json());
    } catch (err) {
        const o = emptyOverrides();
        o.warnings.push(`overrides.json could not be loaded (${err instanceof Error ? err.message : String(err)}).`);
        return o;
    }
}
