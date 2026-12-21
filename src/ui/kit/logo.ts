/** The AvaSheet mark (same drawing as public/favicon.svg): a figure with a turnaround arc. */
export function logoMark(size: number): SVGSVGElement {
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 64 64");
    svg.setAttribute("width", String(size));
    svg.setAttribute("height", String(size));
    svg.setAttribute("aria-hidden", "true");
    svg.innerHTML = '<rect width="64" height="64" rx="16.6" fill="#ff8a5c"/>'
        + '<circle cx="32" cy="17.3" r="6.4" fill="#0f1117"/>'
        + '<rect x="23" y="27" width="18" height="25.6" rx="6.4" fill="#0f1117"/>'
        + '<path d="M9.2 31.8A24.3 19.2 0 0 1 54.8 31.8" fill="none" stroke="#fff" stroke-width="3.8" stroke-linecap="round"/>';
    return svg;
}
