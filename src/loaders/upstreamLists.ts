import type { GameId, UpstreamEntry } from "../shared/types";
import { upstreamRes, upstreamUrl } from "../shared/upstream";

/** Where each game's lists live on the upstream host (SPEC §2.1). */
export const GAME_SOURCES: readonly { game: GameId; list: string; skins: string }[] = [
    { game: "Genshin", list: "gi/genshin.json", skins: "gi/skins.json" },
    { game: "HSR", list: "hsr/hsr.json", skins: "hsr/skins.json" },
    { game: "ZZZ", list: "zzz/zzz.json", skins: "zzz/skins.json" },
    { game: "WuWa", list: "ww/wuwa.json", skins: "ww/skins.json" },
    { game: "HNA", list: "hna/hna.json", skins: "hna/skins.json" },
    { game: "NTE", list: "nte/nte.json", skins: "nte/skins.json" }
];

export interface GameLists {
    game: GameId;
    characters: UpstreamEntry[];
    skins: UpstreamEntry[];
}

export interface UpstreamLists {
    games: GameLists[];
    extras: UpstreamEntry[];
    /** Human-readable problems (one per failed list / skipped entry group). */
    warnings: string[];
}

export function isUpstreamEntry(v: unknown): v is UpstreamEntry {
    if (typeof v !== "object" || v === null) return false;
    const o = v as Record<string, unknown>;
    return typeof o.id === "number"
        && typeof o.name === "string" && o.name.length > 0
        && typeof o.directory === "string" && o.directory.length > 0
        && typeof o.pmx === "string" && o.pmx.length > 0
        && typeof o.image === "string"
        && typeof o.rarity === "number"
        && (o.exception === undefined || typeof o.exception === "boolean");
}

async function fetchJson(url: string, signal?: AbortSignal): Promise<unknown> {
    const res = await fetch(url, { signal });
    if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
    return await res.json();
}

async function fetchEntries(url: string, label: string, warnings: string[], signal?: AbortSignal): Promise<UpstreamEntry[]> {
    try {
        const data = await fetchJson(url, signal);
        if (!Array.isArray(data)) throw new Error("not a list");
        const ok = data.filter(isUpstreamEntry);
        const skipped = data.length - ok.length;
        if (skipped > 0) {
            console.warn(`[lists] ${label}: skipped ${skipped} malformed entries`);
        }
        // Fill optional string fields so filters never see undefined.
        return ok.map(e => ({
            ...e,
            weaponType: typeof e.weaponType === "string" ? e.weaponType : "",
            element: typeof e.element === "string" ? e.element : "",
            gender: typeof e.gender === "string" ? e.gender : ""
        }));
    } catch (err) {
        if (signal?.aborted) throw err;
        warnings.push(`${label} could not be loaded (${err instanceof Error ? err.message : String(err)}).`);
        return [];
    }
}

/** Fetches all upstream lists in parallel; one failing list never blocks the others. */
export async function fetchUpstreamLists(signal?: AbortSignal): Promise<UpstreamLists> {
    const warnings: string[] = [];
    const games = await Promise.all(GAME_SOURCES.map(async (src): Promise<GameLists> => {
        const [characters, skins] = await Promise.all([
            fetchEntries(upstreamUrl(src.list), `${src.game} character list`, warnings, signal),
            fetchEntries(upstreamUrl(src.skins), `${src.game} skin list`, warnings, signal)
        ]);
        return { game: src.game, characters, skins };
    }));
    const extras = await fetchEntries(upstreamRes("res/assets/extras.json"), "Extra characters", warnings, signal);
    return { games, extras, warnings };
}
