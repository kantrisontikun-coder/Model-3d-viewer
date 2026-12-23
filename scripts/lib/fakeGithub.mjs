// In-memory stand-in for the few GitHub API calls the private library uses (SPEC §13).
// Used by the unit tests and by scripts/smoke.mjs; the real API needs the owner's key.
import { createHash } from "node:crypto";

const sha1 = (type, buf) => createHash("sha1").update(`${type} ${buf.length}\0`).update(buf).digest("hex");

export class FakeGithub {
    constructor({ key = "good-key", login = "owner", repos = [] } = {}) {
        this.key = key;
        this.login = login;
        this.repos = new Map(repos.map(name => [`${login}/${name}`, this.#emptyRepo()]));
        this.log = [];
        /** Responses returned instead of the next matching calls: { match: RegExp, status, headers, network }. */
        this.failures = [];
        /** Called before a branch update, to play another device saving at the same moment. */
        this.beforeUpdate = null;
    }

    #emptyRepo() {
        const repo = { blobs: new Map(), trees: new Map(), commits: new Map(), head: "" };
        const readme = this.#blob(repo, Buffer.from("# library\n"));
        repo.head = this.#commit(repo, this.#tree(repo, new Map([["README.md", readme]])), "");
        return repo;
    }
    #blob(repo, buf) { const s = sha1("blob", buf); repo.blobs.set(s, buf); return s; }
    #tree(repo, files) { const s = sha1("tree", Buffer.from(JSON.stringify([...files]))); repo.trees.set(s, files); return s; }
    #commit(repo, tree, parent) { const s = sha1("commit", Buffer.from(tree + parent + repo.commits.size)); repo.commits.set(s, { tree, parent }); return s; }

    /** Files at the current head: path → Buffer. */
    files(name) {
        const repo = this.repos.get(`${this.login}/${name}`);
        return new Map([...repo.trees.get(repo.commits.get(repo.head).tree)].map(([p, s]) => [p, repo.blobs.get(s)]));
    }

    /** Adds files with one commit, as another device would. */
    put(name, files) {
        const repo = this.repos.get(`${this.login}/${name}`);
        const tree = new Map(repo.trees.get(repo.commits.get(repo.head).tree));
        for (const [p, text] of Object.entries(files)) tree.set(p, this.#blob(repo, Buffer.from(text)));
        repo.head = this.#commit(repo, this.#tree(repo, tree), repo.head);
    }

    /** One API call. `path` starts with "/"; returns { status, headers, body: Buffer } or null for a network failure. */
    handle(method, path, headers, body) {
        const url = new URL(path, "https://api.github.com");
        const p = decodeURIComponent(url.pathname);
        this.log.push(`${method} ${p}`);
        const json = (status, data, extra = {}) => ({ status, headers: { "content-type": "application/json", ...extra }, body: Buffer.from(JSON.stringify(data)) });
        const i = this.failures.findIndex(f => f.match.test(`${method} ${p}`));
        if (i >= 0) {
            const [f] = this.failures.splice(i, 1);
            return f.network ? null : json(f.status, { message: f.message ?? "failure" }, f.headers);
        }
        const h = Object.fromEntries(Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v]));
        if (h.authorization !== `Bearer ${this.key}`) return json(401, { message: "Bad credentials" });
        if (p === "/user") return json(200, { login: this.login });
        const m = /^\/repos\/([^/]+\/[^/]+)(\/.*)?$/.exec(p);
        const repo = m && this.repos.get(m[1]);
        if (!repo) return json(404, { message: "Not Found" });
        const rest = m[2] ?? "";
        const raw = /raw/.test(h.accept ?? "");
        const sent = body ? JSON.parse(body) : null;
        if (method === "GET" && rest === "") return json(200, { default_branch: "main", private: true });
        if (method === "GET" && rest === "/git/ref/heads/main") return json(200, { object: { sha: repo.head } });
        if (method === "GET" && rest.startsWith("/git/commits/")) {
            const c = repo.commits.get(rest.slice(13));
            return c ? json(200, { tree: { sha: c.tree } }) : json(404, {});
        }
        if (method === "GET" && rest.startsWith("/contents/")) {
            const c = repo.commits.get(url.searchParams.get("ref") ?? repo.head);
            const s = c && repo.trees.get(c.tree).get(rest.slice(10));
            if (!s) return json(404, { message: "Not Found" });
            return raw ? { status: 200, headers: { "content-type": "application/vnd.github.raw+json" }, body: repo.blobs.get(s) } : json(200, { sha: s });
        }
        if (method === "GET" && rest.startsWith("/git/blobs/")) {
            const b = repo.blobs.get(rest.slice(11));
            return b && raw ? { status: 200, headers: { "content-type": "application/vnd.github.raw+json" }, body: b } : json(404, {});
        }
        if (method === "POST" && rest === "/git/blobs") return json(201, { sha: this.#blob(repo, Buffer.from(sent.content, sent.encoding)) });
        if (method === "POST" && rest === "/git/trees") {
            const files = new Map(repo.trees.get(sent.base_tree));
            for (const e of sent.tree) {
                if (e.sha === null) {
                    if (!files.delete(e.path)) return json(422, { message: "GitRPC::BadObjectState" });
                } else if (e.content !== undefined) files.set(e.path, this.#blob(repo, Buffer.from(e.content)));
                else if (repo.blobs.has(e.sha)) files.set(e.path, e.sha);
                else return json(422, { message: "tree.sha is not a valid blob" });
            }
            return json(201, { sha: this.#tree(repo, files) });
        }
        if (method === "POST" && rest === "/git/commits") return json(201, { sha: this.#commit(repo, sent.tree, sent.parents[0]) });
        if (method === "PATCH" && rest === "/git/refs/heads/main") {
            const hook = this.beforeUpdate;
            this.beforeUpdate = null;
            hook?.();
            if (repo.commits.get(sent.sha)?.parent !== repo.head) return json(422, { message: "Update is not a fast forward" });
            repo.head = sent.sha;
            return json(200, { object: { sha: sent.sha } });
        }
        return json(404, { message: `not faked: ${method} ${rest}` });
    }

    /** A `fetch` that talks to this fake. */
    get fetch() {
        return async (input, init = {}) => {
            const u = new URL(String(input));
            const r = this.handle(init.method ?? "GET", u.pathname + u.search, Object.fromEntries(new Headers(init.headers)), init.body);
            if (!r) throw new TypeError("Failed to fetch");
            return new Response(r.body, { status: r.status, headers: r.headers });
        };
    }
}
