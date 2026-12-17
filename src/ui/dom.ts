type Child = Node | string | null | undefined | false;
type Props = Record<string, unknown> & {
    class?: string;
    style?: string;
};

/** Tiny DOM helper: h("button", { class: "…", onclick: fn }, "text"). */
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Props = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
        if (v === undefined || v === null || v === false) continue;
        if (k === "class") el.className = String(v);
        else if (k === "style") el.setAttribute("style", String(v));
        else if (k.startsWith("on") && typeof v === "function") el.addEventListener(k.slice(2), v as EventListener);
        else if (k in el && typeof v !== "string") (el as unknown as Record<string, unknown>)[k] = v;
        else el.setAttribute(k, v === true ? "" : String(v));
    }
    for (const c of children) {
        if (c === null || c === undefined || c === false) continue;
        el.append(c);
    }
    return el;
}

export function clear(el: Element): void {
    while (el.firstChild) el.firstChild.remove();
}
