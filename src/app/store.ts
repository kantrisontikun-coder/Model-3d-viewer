/** Minimal typed store: immutable snapshots + subscribe (replaces upstream SceneStateStore). */
export class Store<T extends object> {
    private _state: T;
    private readonly _listeners = new Set<(s: T, prev: T) => void>();

    public constructor(initial: T) {
        this._state = initial;
    }

    public get(): T {
        return this._state;
    }

    public set(patch: Partial<T>): void {
        const prev = this._state;
        this._state = { ...prev, ...patch };
        for (const l of this._listeners) l(this._state, prev);
    }

    public subscribe(l: (s: T, prev: T) => void): () => void {
        this._listeners.add(l);
        return (): void => { this._listeners.delete(l); };
    }
}
