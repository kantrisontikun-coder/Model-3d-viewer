// Validates public/overrides.json with the same code the app uses (src/loaders/overrides.ts).
// Usage: npm run validate:overrides [-- --online]
// (Behind an HTTP proxy, run with NODE_USE_ENV_PROXY=1 so Node's fetch uses it.)
//   --online  also checks that every overridden model directory exists in the upstream lists
//             and that its PMX file is reachable.
import { readFileSync } from "node:fs";
import { createServer } from "vite";

const online = process.argv.includes("--online");
const server = await createServer({ server: { middlewareMode: true }, appType: "custom", logLevel: "error" });
let failed;
try {
    const { parseOverrides } = await server.ssrLoadModule("/src/loaders/overrides.ts");
    let raw;
    try {
        raw = JSON.parse(readFileSync("public/overrides.json", "utf8"));
    } catch (err) {
        console.error(`✗ public/overrides.json is not valid JSON: ${err.message}`);
        process.exit(1);
    }
    const o = parseOverrides(raw);
    for (const w of o.warnings) console.error(`✗ ${w}`);
    failed = o.warnings.length > 0;
    console.log(`overrides: ${o.models.size} model(s), ${o.aliases.size} alias entr(y/ies), ${o.hidden.size} hidden`);

    if (online) {
        const { fetchUpstreamLists } = await server.ssrLoadModule("/src/loaders/upstreamLists.ts");
        const { upstreamUrl } = await server.ssrLoadModule("/src/shared/upstream.ts");
        const lists = await fetchUpstreamLists();
        for (const w of lists.warnings) { console.error(`✗ upstream: ${w}`); failed = true; }
        const entries = [...lists.extras, ...lists.games.flatMap(g => [...g.characters, ...g.skins])];
        for (const dir of [...o.models.keys(), ...o.hidden]) {
            const e = entries.find(x => x.directory === dir);
            if (!e) { console.error(`✗ "${dir}" is not a model directory in the upstream lists`); failed = true; continue; }
            const res = await fetch(upstreamUrl(`${e.directory}/${e.pmx}`), { method: "HEAD" });
            if (!res.ok) { console.error(`✗ ${dir}: PMX returned ${res.status}`); failed = true; }
            else console.log(`✓ ${dir} (${e.name})`);
        }
    }
} finally {
    await server.close();
}
if (failed) process.exit(1);
console.log("✓ overrides.json is valid");
