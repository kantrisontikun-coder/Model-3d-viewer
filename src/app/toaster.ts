import type { AppState, Toast } from "./state";
import type { Store } from "./store";

/** Toast messages (SPEC §3.5: nothing fails silently). Errors stay until dismissed. */
export class Toaster {
    private _id = 0;

    public constructor(private readonly _store: Store<AppState>) {}

    public show(kind: Toast["kind"], message: string, action?: Toast["action"]): void {
        const toast: Toast = { id: ++this._id, kind, message };
        if (action) toast.action = action;
        this._store.set({ toasts: [...this._store.get().toasts, toast] });
        if (kind !== "error") setTimeout(() => this.dismiss(toast.id), 8000);
    }

    public dismiss(id: number): void {
        this._store.set({ toasts: this._store.get().toasts.filter(t => t.id !== id) });
    }
}
