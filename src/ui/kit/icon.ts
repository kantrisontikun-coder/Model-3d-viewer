import { createElement } from "lucide";

/** A Lucide icon definition, e.g. `Info` from `import { Info } from "lucide"` (ADR 0002). */
export type IconDef = Parameters<typeof createElement>[0];

/** Inline Lucide SVG with the UI's stroke weight. Decorative: the button around it carries the name. */
export function icon(def: IconDef, size = 18, extraClass = ""): SVGElement {
    return createElement(def, {
        width: size,
        height: size,
        "stroke-width": 1.75,
        "aria-hidden": "true",
        class: `shrink-0 pointer-events-none ${extraClass}`.trim()
    });
}
