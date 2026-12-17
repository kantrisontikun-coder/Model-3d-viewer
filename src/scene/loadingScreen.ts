import type { ILoadingScreen } from "@babylonjs/core/Loading/loadingScreen";

import { upstreamRes } from "../shared/upstream";

/** Port of upstream CustomLoadingScreen.js (element-coloured spinner + progress bar + GIF). */
const ELEMENT_COLORS: Record<string, string> = {
    Pyro: "#ff7a4d", Hydro: "#4fc3f7", Anemo: "#74e0c0", Electro: "#c07af0", Dendro: "#9bd44a",
    Cryo: "#a5e8ff", Geo: "#f6c445", HSR: "#8f7bff", Universal: "#c9a86a"
};
const DEFAULT_ACCENT = "#c9a86a";
const LOADING_GIFS = ["paimon_load", "kururin", "guinaifen", "furina", "bangboo"];
const SPINNER_PATH = "M40.21,126.43c3.7-7.31,7.67-14.44,12-21.32l3.36-5.1,3.52-5c1.23-1.63,2.41-3.29,3.65-4.91s2.53-3.21,3.82-4.79A185.2,185.2,0,0,1,83.4,67.43a208,208,0,0,1,19-15.66c3.35-2.41,6.74-4.78,10.25-7s7.11-4.28,10.75-6.32c7.29-4,14.73-8,22.53-11.49,3.9-1.72,7.88-3.3,12-4.64a104.22,104.22,0,0,1,12.44-3.23,62.44,62.44,0,0,1,12.78-1.39A25.92,25.92,0,0,1,196,21.44a6.55,6.55,0,0,1,2.05,9,6.66,6.66,0,0,1-1.64,1.78l-.41.29a22.07,22.07,0,0,1-5.78,3,30.42,30.42,0,0,1-5.67,1.62,37.82,37.82,0,0,1-5.69.71c-1,0-1.9.18-2.85.26l-2.85.24q-5.72.51-11.48,1.1c-3.84.4-7.71.82-11.58,1.4a112.34,112.34,0,0,0-22.94,5.61c-3.72,1.35-7.34,3-10.94,4.64s-7.14,3.51-10.6,5.51A151.6,151.6,0,0,0,68.56,87C67.23,88.48,66,90,64.64,91.56s-2.51,3.15-3.75,4.73l-3.54,4.9c-1.13,1.66-2.23,3.35-3.33,5a127,127,0,0,0-10.93,21.49,1.58,1.58,0,1,1-3-1.15S40.19,126.47,40.21,126.43Z";

function accentFor(elementOrColor: string | undefined): string {
    if (!elementOrColor) return DEFAULT_ACCENT;
    if (elementOrColor.startsWith("#")) return elementOrColor;
    return ELEMENT_COLORS[elementOrColor] ?? DEFAULT_ACCENT;
}

function spinnerSvg(color: string): string {
    const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 392 392'><path fill='${color}' d='${SPINNER_PATH}'/></svg>`;
    return "data:image/svg+xml," + encodeURIComponent(svg);
}

const KEYFRAMES = `@keyframes spin1{0%{transform:rotate(0deg)}100%{transform:rotate(360deg)}}
@keyframes lsPulse{0%,100%{opacity:.65}50%{opacity:1}}
@keyframes lsShimmer{0%{background-position:200% 0}100%{background-position:-200% 0}}`;

export class LoadingScreen implements ILoadingScreen {
    public loadingUIBackgroundColor = "black";
    public loadingUIText = "Loading";
    private _root: HTMLDivElement | null = null;
    private _label: HTMLDivElement | null = null;
    private _fill: HTMLDivElement | null = null;
    private _spinner: HTMLImageElement | null = null;
    private _accent = DEFAULT_ACCENT;

    public displayLoadingUI(): void {
        if (this._root) return;
        const root = document.createElement("div");
        root.id = "babylonjsLoadingDiv";
        root.style.cssText = "position:fixed;inset:0;z-index:1000;pointer-events:none;background:black;opacity:0;transition:opacity 1.5s ease;";
        const style = document.createElement("style");
        style.textContent = KEYFRAMES;
        root.appendChild(style);

        const gif = new Image();
        gif.alt = "";
        gif.src = upstreamRes(`res/assets/loads/${LOADING_GIFS[Math.floor(Math.random() * LOADING_GIFS.length)]}.gif`);
        gif.style.cssText = "position:absolute;left:50%;top:50%;width:150px;transform:translate(-50%,-50%);";
        root.appendChild(gif);

        const spinWrap = document.createElement("div");
        spinWrap.style.cssText = "position:absolute;left:50%;top:50%;width:300px;transform:translate(-50%,-50%);";
        const spinner = new Image();
        spinner.alt = "";
        spinner.src = spinnerSvg(this._accent);
        spinner.style.cssText = "width:100%;animation:spin1 .75s infinite linear;transform-origin:50% 50%;";
        spinWrap.appendChild(spinner);
        root.appendChild(spinWrap);

        const panel = document.createElement("div");
        panel.style.cssText = "position:absolute;left:50%;top:50%;margin-top:132px;transform:translateX(-50%);width:min(320px,72vw);display:flex;flex-direction:column;align-items:center;gap:12px;";
        const label = document.createElement("div");
        label.style.cssText = "font:500 15px 'Segoe UI',system-ui,sans-serif;letter-spacing:.4px;color:#e8e8ee;text-align:center;text-shadow:0 1px 3px rgba(0,0,0,.6);animation:lsPulse 1.6s ease-in-out infinite;";
        label.textContent = this.loadingUIText;
        const track = document.createElement("div");
        track.style.cssText = "width:100%;height:6px;border-radius:999px;background:rgba(255,255,255,.15);overflow:hidden;box-shadow:inset 0 0 0 1px rgba(255,255,255,.08);";
        const fill = document.createElement("div");
        fill.style.cssText = `width:0%;height:100%;border-radius:999px;background:${this._accent};box-shadow:0 0 10px ${this._accent};transition:width .3s ease;background-size:200% 100%;animation:lsShimmer 1.8s linear infinite;`;
        track.appendChild(fill);
        panel.append(label, track);
        root.appendChild(panel);

        document.body.appendChild(root);
        requestAnimationFrame(() => { root.style.opacity = "1"; });
        this._root = root;
        this._label = label;
        this._fill = fill;
        this._spinner = spinner;
    }

    public hideLoadingUI(): void {
        const root = this._root;
        if (!root) return;
        this._root = null;
        this._label = null;
        this._fill = null;
        this._spinner = null;
        root.style.opacity = "0";
        const remove = (): void => root.remove();
        root.addEventListener("transitionend", remove, { once: true });
        setTimeout(remove, 2000); // transitionend may not fire if the tab is hidden
    }

    /** Element name ("Pyro", "HSR", …) or CSS colour. */
    public setAccentColor(elementOrColor: string | undefined): void {
        this._accent = accentFor(elementOrColor);
        if (this._spinner) this._spinner.src = spinnerSvg(this._accent);
        if (this._fill) {
            this._fill.style.background = this._accent;
            this._fill.style.boxShadow = `0 0 10px ${this._accent}`;
        }
    }

    public setProgress(label: string, percent: number): void {
        if (this._label) this._label.textContent = label;
        if (this._fill) this._fill.style.width = `${Math.max(0, Math.min(100, percent || 0))}%`;
    }
}
