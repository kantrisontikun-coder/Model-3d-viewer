import type { LibraryIndex } from "../shared/libraryIndex";
import { EMPTY_INDEX, parseIndex } from "../shared/libraryIndex";

/**
 * Reads and writes the owner's private model library: private GitHub repositories, reached with a
 * key the owner made for them (fine-grained token, "Contents: read and write"). SPEC §13, ADR 0005.
 * Same idea as the upstream site (lists + files in one repo per game), but locked.
 */
const API = "https://api.github.com";
const INDEX_FILE = "library.json";
const MAX_TRIES = 4;
/** Longest wait GitHub may ask for before we give up and tell the user. */
const MAX_WAIT_MS = 5 * 60_000;

/** The key was refused (wrong, expired or deleted). */
export class LibraryKeyError extends Error {
    public constructor() {
        super("GitHub did not accept the key. It may be mistyped, expired or deleted. Create a new key and connect again.");
        this.name = "LibraryKeyError";
    }
}

export interface LibraryRepo {
    /** "owner/name". */
    path: string;
    branch: string;
}

/** One file of a save: an uploaded blob, inline text, or `sha: null` = delete. */
export type LibraryFile = { path: string; sha: string | null } | { path: string; content: string };

export interface LibraryChange {
    index: LibraryIndex;
    files: LibraryFile[];
}

type Fetch = (input: string, init?: RequestInit) => Promise<Response>;

function toBase64(bytes: Uint8Array): string {
    const step = 0x8000 - (0x8000 % 3); // whole base64 groups, so the pieces can be joined
    let out = "";
    for (let i = 0; i < bytes.length; i += step) out += btoa(String.fromCharCode(...bytes.subarray(i, i + step)));
    return out;
}

export class GithubLibrary {
    private readonly _key: string;
    private readonly _fetch: Fetch;
    private readonly _wait: (ms: number) => Promise<void>;

    public constructor(key: string, fetchFn: Fetch = (input, init) => fetch(input, init), wait = (ms: number): Promise<void> => new Promise(r => setTimeout(r, ms))) {
        this._key = key;
        this._fetch = fetchFn;
        this._wait = wait;
    }

    /** Account name the key belongs to. */
    public async login(): Promise<string> {
        const user = await this._json<{ login: string }>("GET", "/user");
        return user.login;
    }

    /** null = the repo does not exist or the key was not given access to it. */
    public async openRepo(owner: string, name: string): Promise<LibraryRepo | null> {
        const path = `${owner}/${name}`;
        const res = await this._call("GET", `/repos/${path}`, { allow404: true });
        if (res.status === 404) return null;
        const info = await res.json() as { default_branch: string };
        return { path, branch: info.default_branch };
    }

    public async readIndex(repo: LibraryRepo, commit?: string): Promise<LibraryIndex> {
        const res = await this._call("GET", `/repos/${repo.path}/contents/${INDEX_FILE}${commit ? `?ref=${commit}` : ""}`, { raw: true, allow404: true });
        return res.status === 404 ? EMPTY_INDEX : parseIndex(await res.text());
    }

    /** Downloads one stored file; `onBytes` gets the size of each piece as it arrives. */
    public async readBlob(repo: LibraryRepo, sha: string, onBytes?: (n: number) => void, signal?: AbortSignal): Promise<Uint8Array> {
        const res = await this._call("GET", `/repos/${repo.path}/git/blobs/${sha}`, { raw: true, signal });
        if (!res.body) return new Uint8Array(await res.arrayBuffer());
        const pieces: Uint8Array[] = [];
        let total = 0;
        const reader = res.body.getReader();
        for (;;) {
            const { done, value } = await reader.read();
            if (done) break;
            pieces.push(value);
            total += value.length;
            onBytes?.(value.length);
        }
        const out = new Uint8Array(total);
        let at = 0;
        for (const p of pieces) { out.set(p, at); at += p.length; }
        return out;
    }

    /** Uploads one file's bytes and returns its id. It becomes part of the library with `save`. */
    public async writeBlob(repo: LibraryRepo, bytes: Uint8Array, signal?: AbortSignal): Promise<string> {
        const res = await this._json<{ sha: string }>("POST", `/repos/${repo.path}/git/blobs`, { encoding: "base64", content: toBase64(bytes) }, signal);
        return res.sha;
    }

    /**
     * Saves files and the changed list as one commit. When another device saved meanwhile, the
     * change is applied again on top of the new list, so nothing is lost.
     */
    public async save(repo: LibraryRepo, message: string, change: (current: LibraryIndex) => LibraryChange): Promise<LibraryIndex> {
        const base = `/repos/${repo.path}/git`;
        for (let attempt = 1; ; attempt++) {
            const head = (await this._json<{ object: { sha: string } }>("GET", `${base}/ref/heads/${repo.branch}`)).object.sha;
            const tree = (await this._json<{ tree: { sha: string } }>("GET", `${base}/commits/${head}`)).tree.sha;
            const { index, files } = change(await this.readIndex(repo, head));
            const newTree = await this._json<{ sha: string }>("POST", `${base}/trees`, {
                base_tree: tree,
                tree: [...files, { path: INDEX_FILE, content: JSON.stringify(index, null, 1) + "\n" }].map(f => ({ mode: "100644", type: "blob", ...f }))
            });
            const commit = await this._json<{ sha: string }>("POST", `${base}/commits`, { message, tree: newTree.sha, parents: [head] });
            const res = await this._call("PATCH", `${base}/refs/heads/${repo.branch}`, { body: { sha: commit.sha }, allow422: true });
            if (res.ok) return index;
            if (attempt >= MAX_TRIES) throw new Error("The library is being changed from another device. Try again in a moment.");
        }
    }

    private async _json<T>(method: string, path: string, body?: unknown, signal?: AbortSignal): Promise<T> {
        return await (await this._call(method, path, { body, signal })).json() as T;
    }

    private async _call(method: string, path: string, opts: { body?: unknown; raw?: boolean; allow404?: boolean; allow422?: boolean; signal?: AbortSignal | undefined } = {}): Promise<Response> {
        for (let attempt = 1; ; attempt++) {
            let res: Response;
            try {
                res = await this._fetch(API + path, {
                    method,
                    cache: "no-store", // the API allows 60 s of caching; a fresh import must show at once
                    headers: {
                        Authorization: `Bearer ${this._key}`,
                        Accept: opts.raw ? "application/vnd.github.raw+json" : "application/vnd.github+json",
                        ...(opts.body === undefined ? {} : { "Content-Type": "application/json" })
                    },
                    ...(opts.body === undefined ? {} : { body: JSON.stringify(opts.body) }),
                    ...(opts.signal ? { signal: opts.signal } : {})
                });
            } catch (err) {
                if (opts.signal?.aborted) throw err;
                if (attempt >= MAX_TRIES) throw new Error("GitHub could not be reached. Check your connection and try again.", { cause: err });
                await this._wait(1000 * 2 ** (attempt - 1));
                continue;
            }
            if (res.ok || (res.status === 404 && opts.allow404) || (res.status === 422 && opts.allow422)) return res;
            if (res.status === 401) throw new LibraryKeyError();

            const waitMs = this._askedToWait(res);
            if ((waitMs !== null || res.status >= 500) && attempt < MAX_TRIES && (waitMs ?? 0) <= MAX_WAIT_MS) {
                await this._wait(waitMs ?? 1000 * 2 ** (attempt - 1));
                continue;
            }
            const message = await res.json().then((d: { message?: string }) => d.message ?? "", () => "");
            if (waitMs !== null) throw new Error("GitHub's hourly limit is used up. Try again in about an hour.");
            if (res.status === 403 && /not accessible/i.test(message)) throw new Error("This key can't change the library. Create a key with “Contents: Read and write”.");
            throw new Error(`GitHub answered ${res.status}${message ? ` (${message})` : ""}.`);
        }
    }

    /** Milliseconds GitHub wants us to wait (rate limits), or null when this is another problem. */
    private _askedToWait(res: Response): number | null {
        if (res.status !== 403 && res.status !== 429) return null;
        const after = Number(res.headers.get("retry-after"));
        if (after > 0) return after * 1000;
        if (res.headers.get("x-ratelimit-remaining") === "0") return Math.max(1000, Number(res.headers.get("x-ratelimit-reset")) * 1000 - Date.now());
        return res.status === 429 ? 60_000 : null;
    }
}
