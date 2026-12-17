import MiniSearch from "minisearch";

import { normalize, toSlug } from "../shared/slug";
import type { Character } from "../shared/types";

/** Fuzzy search like upstream (fuzzy 0.2, prefix) over names + aliases (SPEC §4.2). */
export class CharacterSearch {
    private readonly _ms: MiniSearch<{ idx: number; name: string; aliases: string }>;

    public constructor(private readonly _chars: readonly Character[]) {
        this._ms = new MiniSearch({
            idField: "idx",
            fields: ["name", "aliases"],
            storeFields: ["idx"],
            searchOptions: { fuzzy: 0.2, prefix: true, boost: { name: 2 } }
        });
        this._ms.addAll(_chars.map((c, idx) => ({ idx, name: normalize(c.base.name), aliases: c.aliases.map(normalize).join(" ") })));
    }

    public search(query: string): Character[] {
        const q = normalize(query).trim();
        if (!q) return [];
        return this._ms.search(q).map(r => this._chars[r.id as number]).filter((c): c is Character => c !== undefined);
    }

    /** Resolve a URL slug: exact slug match first, then fuzzy (upstream findFirstCharByName). */
    public findBySlug(slug: string): Character | undefined {
        const s = toSlug(slug);
        if (!s) return undefined;
        const exact = this._chars.find(c => toSlug(c.base.name) === s || c.aliases.some(a => toSlug(a) === s));
        return exact ?? this.search(slug)[0];
    }
}
