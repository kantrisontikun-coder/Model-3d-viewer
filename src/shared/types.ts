/** Games shown as tabs: upstream order (SPEC §4.2), then the owner's private library (SPEC §13). */
export const GAME_IDS = ["Genshin", "HSR", "ZZZ", "WuWa", "HNA", "NTE", "HI3", "Ananta"] as const;
export type GameId = (typeof GAME_IDS)[number];

/** Fixed camera sides of the camera pill (SPEC §12.4). */
export type CameraView = "front" | "side" | "back";

/** What the scene draws behind the model (SPEC §12.3). */
export type SceneBackdrop = "hoyo-dark" | "hoyo-light" | "studio-dark" | "studio-light" | "cutout";
/** Background choice in the Background tab: the element stage sphere, or one of the scene backdrops. */
export type Backdrop = "stage" | SceneBackdrop;

/**
 * One entry of an upstream character or skin list (`gi/genshin.json`, `gi/skins.json`, …).
 * Shape documented in docs/UPSTREAM_AUDIT.md §1.3.
 */
export interface UpstreamEntry {
    id: number;
    name: string;
    weaponType: string;
    element: string;
    gender: string;
    rarity: number;
    /** Model folder relative to the upstream host, e.g. "ww/chars/Lucielle". Unique per model. */
    directory: string;
    /** Portrait path relative to the upstream host. */
    image: string;
    /** PMX file name inside `directory`. */
    pmx: string;
    region?: string;
    /** Upstream flag: load without skeleton/morph. */
    exception?: boolean;
}

/** A selectable outfit of a character (the default outfit is the base entry). */
export interface Outfit {
    entry: UpstreamEntry;
    /** Display label, e.g. "Default", "Swimsuit". */
    label: string;
    isDefault: boolean;
}

export interface Character {
    /** Stable key "<game>/<name>", e.g. "WuWa/Lucielle". */
    key: string;
    /** "Local" = a model the user opened from their own files (SPEC §8). */
    game: GameId | "Extra" | "Local";
    base: UpstreamEntry;
    /** Default outfit first, then skins in upstream order. */
    outfits: Outfit[];
    aliases: string[];
}

/** A texture that the PMX referenced but that could not be loaded. */
export interface MissingTexture {
    kind: "diffuse" | "sphere" | "toon";
    material: string;
    url: string;
}
