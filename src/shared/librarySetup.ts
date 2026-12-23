import { toSlug } from "./slug";
import type { Character, GameId } from "./types";

/**
 * Games of the owner's private library and the private repository each one lives in (SPEC §13).
 * One repo per game keeps each under GitHub's recommended size. To add a game: add its id to
 * GAME_IDS, its labels and (empty) filters, and a line here; then create the private repo.
 */
export const LIBRARY_GAMES = [
    { game: "HI3", repo: "model-library-hi3" },
    { game: "Ananta", repo: "model-library-ananta" }
] as const satisfies readonly { game: GameId; repo: string }[];

export type LibraryGameId = (typeof LIBRARY_GAMES)[number]["game"];

export function isLibraryGame(game: string): game is LibraryGameId {
    return LIBRARY_GAMES.some(g => g.game === game);
}

/** Name used in a character's link: library characters carry their game ("Kiana" is also in HNA). */
export function linkName(c: Pick<Character, "game" | "base">): string {
    return isLibraryGame(c.game) ? `${c.game} ${c.base.name}` : c.base.name;
}

/** Is this the link of a library character? Then the library's list is needed before opening it. */
export function isLibraryLink(slug: string): boolean {
    return LIBRARY_GAMES.some(g => toSlug(slug).startsWith(g.game.toLowerCase()));
}

/** GitHub's "new fine-grained token" page, filled in; the owner only picks the repositories. */
export const NEW_KEY_URL = "https://github.com/settings/personal-access-tokens/new?" + new URLSearchParams({
    name: "AvaSheet library", description: "Lets my own viewer open my private model library.", contents: "write", expires_in: "366"
}).toString();
