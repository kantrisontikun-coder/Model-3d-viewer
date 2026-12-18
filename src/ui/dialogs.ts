import type { AppActions } from "../app/actions";
import type { AppState } from "../app/state";
import { clear, h } from "./kit/dom";

/** Missing-texture report (SPEC §3.5) and the full-screen fatal error (SPEC §2.1). */
export function mountDialogs(root: HTMLElement, app: AppActions): void {
    const report = h("div", { class: "pointer-events-auto fixed inset-0 z-40 bg-black/50 flex items-center justify-center p-3 hidden" });
    report.addEventListener("click", e => { if (e.target === report) app.setTextureReportOpen(false); });
    const fatal = h("div", { class: "pointer-events-auto fixed inset-0 z-50 bg-black text-white flex flex-col items-center justify-center gap-4 p-6 text-center hidden" });
    root.append(report, fatal);

    const render = (s: AppState): void => {
        report.classList.toggle("hidden", !s.textureReportOpen);
        if (s.textureReportOpen) {
            clear(report);
            const list = h("ul", { class: "text-xs sm:text-sm font-mono space-y-1 overflow-y-auto max-h-[50vh] break-all" });
            for (const m of s.missingTextures) {
                list.append(h("li", {}, h("span", { class: "text-amber-300" }, `[${m.kind}] `), `${m.material}: `, h("a", { href: m.url, target: "_blank", rel: "noopener", class: "underline" }, decodeURI(m.url))));
            }
            report.append(h("div", { class: "bg-[rgb(44,48,50)] text-white rounded-2xl shadow-2xl w-full max-w-2xl p-4 flex flex-col gap-3", role: "dialog", "aria-modal": "true" },
                h("div", { class: "flex items-center justify-between" },
                    h("h2", { class: "text-lg font-semibold" }, `${s.missingTextures.length} missing texture${s.missingTextures.length === 1 ? "" : "s"}`),
                    h("button", { class: "text-xl px-2", "aria-label": "Close", onclick: () => app.setTextureReportOpen(false) }, "✕")),
                h("p", { class: "text-sm text-gray-300" }, "These texture files were not found on the host, so those parts are drawn without colour. File paths on the web are case-sensitive — a folder named \"TEX\" is not the same as \"tex\"."),
                list));
        }
        fatal.classList.toggle("hidden", s.phase !== "fatal");
        if (s.phase === "fatal") {
            clear(fatal);
            fatal.append(h("p", { class: "max-w-md text-base" }, s.fatalMessage),
                h("button", { class: "px-4 py-2 rounded-xl bg-white text-black font-semibold", onclick: () => window.location.reload() }, "Retry"));
        }
    };
    render(app.store.get());
    app.store.subscribe(render);
}
