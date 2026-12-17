import type { AbstractEngine } from "@babylonjs/core/Engines/abstractEngine";

/** Render-resolution steps, as a fraction of device pixels (SPEC §3.6: floor ≈ 0.6×). */
const STEPS = [1, 0.85, 0.7, 0.6] as const;
const SAMPLE_MS = 500;
const LOW_FPS = 40;
const HIGH_FPS = 55;
/** Samples in a row before changing a step: 2 s to go down, 6 s to come back up. */
const DOWN_AFTER = 4;
const UP_AFTER = 12;

/**
 * Automatic quality (SPEC §3.6): watches the frame rate and lowers the render resolution in
 * steps when it stays below ~40 FPS, raising it again when there is headroom. Only resolution
 * changes — lighting and colours stay the same.
 */
export class AutoQuality {
    private _step = 0;
    private _enabled = false;
    private _low = 0;
    private _high = 0;
    private _holdUntil = 0;
    private readonly _baseLevel: number;
    private _timer: ReturnType<typeof setInterval> | null = null;

    public constructor(private readonly _engine: AbstractEngine, private readonly _onChange: (fraction: number) => void) {
        // The engine was created with adaptToDeviceRatio, so this is 1 / devicePixelRatio.
        this._baseLevel = _engine.getHardwareScalingLevel();
    }

    /** Current render resolution as a fraction of device pixels. */
    public get fraction(): number {
        return STEPS[this._step] ?? 1;
    }

    public setEnabled(on: boolean): void {
        this._enabled = on;
        if (!on) this._setStep(0);
        if (on && !this._timer) this._timer = setInterval(() => this._sample(), SAMPLE_MS);
        if (!on && this._timer) {
            clearInterval(this._timer);
            this._timer = null;
        }
    }

    /** Ignore the frame rate for a while (model loading and shader compiles are not "slow"). */
    public hold(ms = 3000): void {
        this._holdUntil = performance.now() + ms;
        this._low = 0;
        this._high = 0;
    }

    private _sample(): void {
        if (!this._enabled || document.hidden || performance.now() < this._holdUntil) return;
        const fps = this._engine.getFps();
        if (!Number.isFinite(fps) || fps <= 0) return;
        if (fps < LOW_FPS) {
            this._high = 0;
            if (++this._low >= DOWN_AFTER && this._step < STEPS.length - 1) this._setStep(this._step + 1);
        } else if (fps > HIGH_FPS) {
            this._low = 0;
            if (++this._high >= UP_AFTER && this._step > 0) this._setStep(this._step - 1);
        } else {
            this._low = 0;
            this._high = 0;
        }
    }

    private _setStep(step: number): void {
        this._low = 0;
        this._high = 0;
        if (step === this._step) return;
        this._step = step;
        this._engine.setHardwareScalingLevel(this._baseLevel / this.fraction);
        this._onChange(this.fraction);
    }
}
