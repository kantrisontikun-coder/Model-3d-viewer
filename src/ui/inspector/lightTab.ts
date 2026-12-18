import type { AppActions } from "../../app/actions";
import { depthToLight, lightToDepth } from "../../app/lightSettings";
import type { AppState } from "../../app/state";
import type { AlphaMode, LightPreset, RenderSettings, ToneMapping } from "../../shared/renderSettings";
import { resolveLightValues } from "../../shared/renderSettings";
import { PRIMARY_BTN, SECONDARY_BTN } from "../kit/controls";
import { h } from "../kit/dom";

type Settings = AppState["light"]["effective"];

interface Control {
    el: HTMLElement;
    /** Writes the current value into the control (skipped while the user is dragging it). */
    update(s: Settings): void;
}

const ROW = "flex items-center gap-2 text-[13px]";
const LABEL = "w-24 shrink-0 text-ink-2";
const VALUE = "w-9 shrink-0 text-right tabular-nums text-ink-3 text-[12px]";

function slider(label: string, min: number, max: number, step: number, read: (s: Settings) => number, write: (v: number) => void): Control {
    const out = h("span", { class: VALUE });
    const input = h("input", {
        type: "range", min: String(min), max: String(max), step: String(step),
        "aria-label": label, class: "focus-ring flex-1 accent-accent min-w-0 h-6 cursor-pointer",
        oninput: (e: Event) => {
            const v = Number((e.currentTarget as HTMLInputElement).value);
            out.textContent = v.toFixed(2);
            write(v);
        }
    });
    return {
        el: h("label", { class: ROW }, h("span", { class: LABEL }, label), input, out),
        update: (s): void => {
            const v = read(s);
            if (document.activeElement !== input) input.value = String(v);
            out.textContent = v.toFixed(2);
        }
    };
}

function select<T extends string>(label: string, options: readonly T[], read: (s: Settings) => T, write: (v: T) => void): Control {
    const sel = h("select", {
        "aria-label": label, class: "focus-ring flex-1 min-w-0 h-8 rounded-lg bg-white/[0.06] px-2 text-ink ring-1 ring-line cursor-pointer",
        onchange: (e: Event) => write((e.currentTarget as HTMLSelectElement).value as T)
    }, ...options.map(o => h("option", { value: o, class: "bg-[#14161d]" }, o)));
    return {
        el: h("label", { class: ROW }, h("span", { class: LABEL }, label), sel),
        update: (s): void => { sel.value = read(s); }
    };
}

function toggle(label: string, read: (s: Settings) => boolean, write: (v: boolean) => void): Control {
    const box = h("input", {
        type: "checkbox", class: "focus-ring w-[18px] h-[18px] accent-accent cursor-pointer",
        onchange: (e: Event) => write((e.currentTarget as HTMLInputElement).checked)
    });
    return {
        el: h("label", { class: ROW + " cursor-pointer" }, h("span", { class: LABEL }, label), box),
        update: (s): void => { box.checked = read(s); }
    };
}

function color(label: string, read: (s: Settings) => [number, number, number], write: (v: [number, number, number]) => void): Control {
    const toHex = (c: [number, number, number]): string => "#" + c.map(v => Math.round(v * 255).toString(16).padStart(2, "0")).join("");
    const input = h("input", {
        type: "color", "aria-label": label, class: "focus-ring w-12 h-7 rounded bg-transparent cursor-pointer",
        oninput: (e: Event) => {
            const hex = (e.currentTarget as HTMLInputElement).value;
            write([1, 3, 5].map(i => Math.round(parseInt(hex.slice(i, i + 2), 16) / 255 * 1000) / 1000) as [number, number, number]);
        }
    });
    return {
        el: h("label", { class: ROW }, h("span", { class: LABEL }, label), input),
        update: (s): void => { if (document.activeElement !== input) input.value = toHex(read(s)); }
    };
}

/**
 * Light tab of the inspector (SPEC §5, §12.3): three simple sliders, Advanced, High quality.
 * Changes apply live and are remembered on this device only.
 */
export function createLightTab(app: AppActions): { el: HTMLElement; render: (s: AppState, prev?: AppState) => void } {
    const set = (p: Partial<RenderSettings>): void => app.setLightTweak(p);
    const light = (s: Settings): ReturnType<typeof resolveLightValues> => resolveLightValues(s);

    const simple: Control[] = [
        slider("Brightness", 0.5, 1.5, 0.01, s => s.exposure, v => set({ exposure: v })),
        slider("Depth", 0, 1, 0.01, s => lightToDepth(light(s).hemiGround[0]), v => set(depthToLight(v))),
        slider("Outline", 0, 3, 0.05, s => (s.outline ? s.outlineScale : 0), v => set({ outlineScale: v, outline: v > 0 }))
    ];
    const advanced: Control[] = [
        select<LightPreset>("Light preset", ["classic", "depth", "depth-strong"], s => s.lightPreset, v => set({ lightPreset: v })),
        slider("Sky light", 0, 1.5, 0.01, s => light(s).hemiIntensity, v => set({ hemiIntensity: v })),
        color("Ground colour", s => light(s).hemiGround, v => set({ hemiGround: v })),
        slider("Sun light", 0, 1.5, 0.01, s => light(s).dirIntensity, v => set({ dirIntensity: v })),
        slider("Contrast", 0.5, 2, 0.01, s => s.contrast, v => set({ contrast: v })),
        select<ToneMapping>("Tone mapping", ["none", "khr-pbr-neutral", "aces"], s => s.toneMapping, v => set({ toneMapping: v })),
        slider("Colour fringe", 0, 2, 0.05, s => s.chromaticAberration, v => set({ chromaticAberration: v })),
        slider("Diffuse", 0.3, 1.2, 0.01, s => s.diffuseScale, v => set({ diffuseScale: v })),
        slider("Ambient", 0, 1, 0.01, s => s.ambientScale, v => set({ ambientScale: v })),
        slider("Sphere add", 0, 1, 0.01, s => s.sphereAddStrength, v => set({ sphereAddStrength: v })),
        slider("Specular", 0, 1, 0.01, s => s.specularScale, v => set({ specularScale: v })),
        toggle("Toon shading", s => s.toon, v => set({ toon: v })),
        select<AlphaMode>("Alpha mode", ["classic", "auto", "opaque", "blend", "test"], s => s.alphaMode, v => set({ alphaMode: v }))
    ];

    // "High quality" (SPEC §3.6): device setting, not part of the character's look.
    const hqBox = h("input", {
        type: "checkbox", class: "focus-ring w-[18px] h-[18px] accent-accent cursor-pointer",
        onchange: (e: Event) => app.setHighQuality((e.currentTarget as HTMLInputElement).checked)
    });
    const hqNote = h("span", { class: "text-[12px] text-ink-3" });
    const hqRow = h("label", { class: ROW + " cursor-pointer" }, h("span", { class: LABEL }, "High quality"), hqBox, hqNote);

    const jsonBox = h("textarea", {
        readonly: true, "aria-label": "Fix as JSON", rows: 6,
        class: "w-full font-mono text-[11px] bg-black/40 text-ink-2 rounded-lg p-2 ring-1 ring-line hidden"
    });
    const custom = h("p", { class: "text-[12px] text-warn" }, "Your own settings are active on this device.");

    const el = h("div", { class: "flex flex-col gap-3" },
        ...simple.map(c => c.el),
        h("details", { class: "group flex flex-col gap-2" },
            h("summary", { class: "focus-ring cursor-pointer select-none rounded py-1 text-[13px] text-ink-2 hover:text-ink" }, "Advanced"),
            h("div", { class: "flex flex-col gap-2 pt-2" }, ...advanced.map(c => c.el), hqRow)),
        custom,
        h("div", { class: "flex flex-wrap gap-2" },
            h("button", { type: "button", class: SECONDARY_BTN, onclick: () => app.resetLightTweaks() }, "Reset"),
            h("button", {
                type: "button", class: PRIMARY_BTN,
                title: "For fixing a character for everyone: copies the settings as an overrides.json entry",
                onclick: () => {
                    void app.copyLightFix().then(json => {
                        jsonBox.value = json;
                        jsonBox.classList.remove("hidden");
                        jsonBox.select();
                    });
                }
            }, "Copy fix as JSON")),
        jsonBox);

    const all = [...simple, ...advanced];
    const render = (s: AppState, prev?: AppState): void => {
        hqBox.checked = s.highQuality;
        hqNote.textContent = s.autoQuality ? `auto · ${Math.round(s.renderScale * 100)}% resolution` : "full resolution";
        if (prev && prev.light === s.light && prev.inspector === "light") return;
        for (const c of all) c.update(s.light.effective);
        custom.classList.toggle("hidden", !s.light.hasTweaks);
        if (prev?.inspector !== "light") jsonBox.classList.add("hidden");
    };
    return { el, render };
}
