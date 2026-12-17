// Texture audit for upstream models (AGENTS.md §4.1 step 3, §5.2).
// Parses the PMX texture table with babylon-mmd's own parser, HEAD-checks every texture URL
// (after this repo's textureRewrite rules), and for each missing file tries the upper/lower/
// Capitalised spelling of its folders and name to suggest an explicit `textureRewrite` rule.
// The suggestion is for a human/agent to review — the app itself never guesses paths.
//
// Usage: npm run audit:assets -- <model directory> [<model directory> ...] [--no-overrides]
//   e.g. npm run audit:assets -- ww/chars/Lucielle nte/chars/Mint/Mint_swimsuit
// Behind an HTTP proxy, run with NODE_USE_ENV_PROXY=1 so Node's fetch uses it.
// Exit code 1 when a texture is still missing.
import { readFileSync } from "node:fs";
import { createServer } from "vite";

const args = process.argv.slice(2);
const useOverrides = !args.includes("--no-overrides");
const dirs = args.filter(a => !a.startsWith("--")).map(d => d.replace(/\/+$/, ""));
if (dirs.length === 0) {
    console.error("usage: npm run audit:assets -- <model directory> [...] [--no-overrides]");
    process.exit(2);
}

const head = async url => {
    for (let attempt = 0; attempt < 3; attempt++) {
        try {
            const res = await fetch(url, { method: "HEAD" });
            return res.status;
        } catch {
            await new Promise(r => setTimeout(r, 500 * (attempt + 1)));
        }
    }
    return 0;
};

/** Limited-concurrency map. */
async function pool(items, n, fn) {
    const out = new Array(items.length);
    let next = 0;
    await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => {
        while (next < items.length) {
            const i = next++;
            out[i] = await fn(items[i]);
        }
    }));
    return out;
}

const caseVariants = s => [...new Set([s, s.toLowerCase(), s.toUpperCase(), s.charAt(0).toUpperCase() + s.slice(1).toLowerCase()])];

/** Spelling variants of a relative path, folders first; at most `limit` candidates. */
function pathVariants(path, limit = 64) {
    const parts = path.split("/");
    let acc = [[]];
    for (let i = 0; i < parts.length; i++) {
        const part = parts[i];
        let opts = caseVariants(part);
        if (i === parts.length - 1) {
            const dot = part.lastIndexOf(".");
            if (dot > 0) {
                const base = part.slice(0, dot);
                const ext = part.slice(dot);
                opts = [...new Set([part, ...caseVariants(base).flatMap(b => caseVariants(ext).map(e => b + e))])];
            }
        }
        acc = acc.flatMap(a => opts.map(o => [...a, o])).slice(0, limit);
    }
    return acc.map(a => a.join("/")).filter(p => p !== path);
}

const server = await createServer({ server: { middlewareMode: true }, appType: "custom", logLevel: "error" });
let stillMissing = 0;
try {
    const { PmxReader } = await server.ssrLoadModule("babylon-mmd/esm/Loader/Parser/pmxReader");
    const { PmxObject } = await server.ssrLoadModule("babylon-mmd/esm/Loader/Parser/pmxObject");
    const { parseOverrides } = await server.ssrLoadModule("/src/loaders/overrides.ts");
    const { rewriteTexturePath } = await server.ssrLoadModule("/src/loaders/textureRewrite.ts");
    const { fetchUpstreamLists } = await server.ssrLoadModule("/src/loaders/upstreamLists.ts");
    const { upstreamUrl } = await server.ssrLoadModule("/src/shared/upstream.ts");

    const overrides = parseOverrides(JSON.parse(readFileSync("public/overrides.json", "utf8")));
    const lists = await fetchUpstreamLists();
    const entries = [...lists.extras, ...lists.games.flatMap(g => [...g.characters, ...g.skins])];

    for (const dir of dirs) {
        const entry = entries.find(e => e.directory === dir);
        if (!entry) {
            console.error(`✗ "${dir}" is not a model directory in the upstream lists`);
            stillMissing++;
            continue;
        }
        const pmxUrl = upstreamUrl(`${entry.directory}/${entry.pmx}`);
        const res = await fetch(encodeURI(pmxUrl));
        if (!res.ok) {
            console.error(`✗ ${dir}: PMX returned ${res.status} (${pmxUrl})`);
            stillMissing++;
            continue;
        }
        const pmx = await PmxReader.ParseAsync(await res.arrayBuffer());

        // Every texture a material uses (shared toon ramps are built in, so they are skipped).
        const used = new Map(); // path -> Set(kind)
        const add = (index, kind) => {
            const path = pmx.textures[index];
            if (path === undefined) return;
            if (!used.has(path)) used.set(path, new Set());
            used.get(path).add(kind);
        };
        for (const m of pmx.materials) {
            add(m.textureIndex, "diffuse");
            if (m.sphereTextureMode !== PmxObject.Material.SphereTextureMode.Off) add(m.sphereTextureIndex, "sphere");
            if (!m.isSharedToonTexture) add(m.toonTextureIndex, "toon");
        }

        const rules = useOverrides ? overrides.models.get(dir)?.textureRewrite ?? [] : [];
        const rows = await pool([...used.keys()], 8, async raw => {
            const path = rewriteTexturePath(raw, rules).replace(/\\/g, "/");
            const status = await head(encodeURI(upstreamUrl(`${dir}/${path}`)));
            return { raw, path, kinds: [...used.get(raw)].join("+"), status };
        });

        const missing = rows.filter(r => r.status !== 200);
        console.log(`\n${dir} (${entry.name}) — ${rows.length} textures, ${missing.length} missing${rules.length ? `, ${rules.length} rewrite rule(s) applied` : ""}`);
        for (const r of rows) {
            const via = r.path !== r.raw.replace(/\\/g, "/") ? `  (PMX: ${r.raw})` : "";
            console.log(`  ${r.status === 200 ? "✓" : "✗"} ${r.status || "ERR"} [${r.kinds}] ${r.path}${via}`);
        }
        if (missing.length === 0) continue;
        stillMissing += missing.length;

        // Try other spellings of each missing path.
        const found = [];
        for (const r of missing) {
            const candidates = pathVariants(r.path);
            const statuses = await pool(candidates, 8, c => head(encodeURI(upstreamUrl(`${dir}/${c}`))));
            const hit = candidates[statuses.indexOf(200)];
            if (hit) found.push({ from: r.raw.replace(/\\/g, "/"), to: hit });
            else console.log(`  ? no spelling of ${r.path} exists on the host — the file may be missing upstream`);
        }
        if (found.length === 0) continue;

        // One folder rule when the same folder fix explains several files, else exact rules.
        const folderOf = p => p.slice(0, p.lastIndexOf("/") + 1);
        const byFolder = new Map();
        for (const f of found) {
            if (f.from.slice(folderOf(f.from).length) !== f.to.slice(folderOf(f.to).length)) continue;
            const key = `${folderOf(f.from).toLowerCase()}→${folderOf(f.to)}`;
            byFolder.set(key, [...(byFolder.get(key) ?? []), f]);
        }
        const rulesOut = [];
        const covered = new Set();
        for (const group of byFolder.values()) {
            if (group.length < 2 || !folderOf(group[0].from)) continue;
            rulesOut.push({ from: folderOf(group[0].from), to: folderOf(group[0].to), match: "prefix-ignore-case" });
            for (const f of group) covered.add(f);
        }
        for (const f of found) if (!covered.has(f)) rulesOut.push({ from: f.from, to: f.to, match: "exact" });
        console.log(`  → suggested rules for public/overrides.json models["${dir}"].textureRewrite (verify, then add a note):`);
        console.log(JSON.stringify(rulesOut, null, 2).replace(/^/gm, "    "));
    }
} finally {
    await server.close();
}
if (stillMissing > 0) {
    console.error(`\n✗ ${stillMissing} texture problem(s) found`);
    process.exit(1);
}
console.log("\n✓ all textures reachable");
