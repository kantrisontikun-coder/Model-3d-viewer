import { skinLabelFromDirectory } from "../shared/slug";
import type { Character, GameId, Outfit, UpstreamEntry } from "../shared/types";
import { GAME_IDS } from "../shared/types";
import type { Overrides } from "./overrides";
import type { UpstreamLists } from "./upstreamLists";

/** Upstream encodes the game in the first digit of `id` (sceneBuilder.ts:160-166). */
const GAME_BY_DIGIT: Record<string, GameId> = { "1": "Genshin", "2": "HSR", "3": "ZZZ", "4": "WuWa", "5": "HNA", "6": "NTE" };

export function gameFromId(id: number): GameId | undefined {
    return GAME_BY_DIGIT[String(Math.abs(id))[0] ?? ""];
}

export interface Catalog {
    byGame: Record<GameId, Character[]>;
    /** Upstream "extras" (Paimon, Pom-Pom, Bangboo, Abby). */
    extras: Character[];
    /** Every selectable character (games + extras). */
    all: Character[];
    /** Directory → character, for every outfit. */
    byDirectory: Map<string, { character: Character; outfit: Outfit }>;
}

function outfitsFor(base: UpstreamEntry, skins: readonly UpstreamEntry[], overrides: Overrides): Outfit[] {
    const out: Outfit[] = [{ entry: base, label: "Default", isDefault: true }];
    const seen = new Set<string>([base.directory + "/" + base.pmx]);
    for (const s of skins) {
        if (s.name !== base.name) continue;
        const key = s.directory + "/" + s.pmx;
        if (seen.has(key) || overrides.hidden.has(s.directory)) continue; // upstream lists contain duplicates
        seen.add(key);
        const custom = overrides.models.get(s.directory)?.skinName;
        out.push({ entry: s, label: custom ?? skinLabelFromDirectory(s.directory, base.name), isDefault: false });
    }
    // Make labels unique ("Skin 1", "Skin 1 (2)") so the strip never shows two identical buttons.
    const counts = new Map<string, number>();
    for (const o of out) {
        const n = (counts.get(o.label) ?? 0) + 1;
        counts.set(o.label, n);
        if (n > 1) o.label = `${o.label} (${n})`;
    }
    return out;
}

export function buildCatalog(lists: UpstreamLists, overrides: Overrides): Catalog {
    // Every game has a list; the private library fills in its own later (SPEC §13).
    const byGame = Object.fromEntries(GAME_IDS.map(g => [g, []])) as unknown as Record<GameId, Character[]>;
    const byDirectory = new Map<string, { character: Character; outfit: Outfit }>();
    const all: Character[] = [];

    const register = (c: Character): void => {
        all.push(c);
        for (const o of c.outfits) byDirectory.set(o.entry.directory, { character: c, outfit: o });
    };

    for (const g of lists.games) {
        const chars: Character[] = [];
        for (const base of g.characters) {
            if (overrides.hidden.has(base.directory)) continue;
            const key = `${g.game}/${base.name}`;
            const c: Character = {
                key,
                game: g.game,
                base,
                outfits: outfitsFor(base, g.skins, overrides),
                aliases: overrides.aliases.get(key) ?? []
            };
            chars.push(c);
            register(c);
        }
        byGame[g.game] = chars;
    }

    const extras: Character[] = [];
    for (const base of lists.extras) {
        const c: Character = {
            key: `Extra/${base.name}`,
            game: "Extra",
            base,
            outfits: [{ entry: base, label: "Default", isDefault: true }],
            aliases: overrides.aliases.get(`Extra/${base.name}`) ?? []
        };
        extras.push(c);
        register(c);
    }
    return { byGame, extras, all, byDirectory };
}

/** Which extra character belongs to which tab (upstream CharacterPanel.tsx:26-33). */
export const EXTRA_BY_TAB: Partial<Record<GameId, string>> = {
    Genshin: "Paimon",
    HSR: "Pom-Pom",
    ZZZ: "Bangboo",
    WuWa: "Abby"
};

/** Stage sphere element for a character (upstream createCharacter rules, sceneBuilder.ts:1393-1404). */
export function stageElementFor(c: Character): string {
    if (c.game === "Local") return "Universal";
    const game = c.game === "Extra" ? extraGame(c) : c.game;
    if (game === "Genshin") return c.base.element || "Universal";
    if (game === "HSR" || game === "HNA") return "HSR";
    return "Universal";
}

function extraGame(c: Character): GameId {
    for (const [game, name] of Object.entries(EXTRA_BY_TAB)) if (name === c.base.name) return game as GameId;
    return "Genshin";
}

/** Game tab a character belongs to (extras map to their tab; local models keep the Genshin tab). */
export function gameOf(c: Character): GameId {
    if (c.game === "Local") return "Genshin";
    return c.game === "Extra" ? extraGame(c) : c.game;
}
