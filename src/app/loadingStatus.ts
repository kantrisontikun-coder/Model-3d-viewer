import { BRAND_ACCENT } from "../shared/brand";
import type { AppState } from "./state";
import type { Store } from "./store";

/** Element accent colours of the loading ring (upstream CustomLoadingScreen ELEMENT_COLORS). */
const ELEMENT_COLORS: Record<string, string> = {
    Pyro: "#ff7a4d", Hydro: "#4fc3f7", Anemo: "#74e0c0", Electro: "#c07af0", Dendro: "#9bd44a",
    Cryo: "#a5e8ff", Geo: "#f6c445", HSR: "#8f7bff", Universal: BRAND_ACCENT
};
const DEFAULT_ACCENT = BRAND_ACCENT;

/**
 * Loading state for the overlay (SPEC §12.5). It is also handed to Babylon as the engine's
 * loading screen (same method names as Babylon's ILoadingScreen), so Babylon never draws its own:
 * the UI draws the overlay from `AppState.loading`.
 */
export class LoadingStatus {
    /** Babylon's ILoadingScreen fields (unused; the UI draws the overlay). */
    public loadingUIBackgroundColor = "transparent";
    public loadingUIText = "Loading";

    public constructor(private readonly _store: Store<AppState>) {}

    public displayLoadingUI(): void {
        if (this._store.get().loading.visible) return;
        this._patch({ visible: true, percent: 0, label: "Loading…" });
    }

    public hideLoadingUI(): void {
        if (!this._store.get().loading.visible) return;
        this._patch({ visible: false });
    }

    /** Who is loading: shown as the round picture and the name. */
    public setSubject(name: string, portrait: string): void {
        this._patch({ name, portrait });
    }

    /** Element name ("Pyro", "HSR", …) or a CSS colour. */
    public setAccentColor(elementOrColor: string | undefined): void {
        const accent = !elementOrColor ? DEFAULT_ACCENT
            : elementOrColor.startsWith("#") ? elementOrColor : ELEMENT_COLORS[elementOrColor] ?? DEFAULT_ACCENT;
        this._patch({ accent });
    }

    public setProgress(label: string, percent: number): void {
        this._patch({ label, percent: Math.max(0, Math.min(100, Math.round(percent || 0))) });
    }

    private _patch(p: Partial<AppState["loading"]>): void {
        this._store.set({ loading: { ...this._store.get().loading, ...p } });
    }
}
