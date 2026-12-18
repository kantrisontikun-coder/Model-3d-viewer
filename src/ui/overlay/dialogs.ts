import { RotateCw } from "lucide";

import type { AppActions } from "../../app/actions";
import type { AppState } from "../../app/state";
import { panelHeader, PRIMARY_BTN } from "../kit/controls";
import { clear, h } from "../kit/dom";
import { icon } from "../kit/icon";
import { MODAL_BACKDROP, modalCard } from "../kit/modal";

/** Missing-texture report (SPEC §3.5) and the full-screen fatal error (SPEC §2.1). */
export function mountDialogs(root: HTMLElement, app: AppActions): void {
    const report = h("div", { class: MODAL_BACKDROP });
    report.addEventListener("click", e => { if (e.target === report) app.setTextureReportOpen(false); });
    const fatal = h("div", { class: "pointer-events-auto fixed inset-0 z-50 flex flex-col items-center justify-center gap-5 bg-[#0d0f14] p-6 text-center text-ink hidden" });
    root.append(report, fatal);
    document.addEventListener("keydown", e => {
        if (e.key === "Escape" && app.store.get().textureReportOpen) app.setTextureReportOpen(false);
    });

    const render = (s: AppState): void => {
        report.classList.toggle("hidden", !s.textureReportOpen);
        if (s.textureReportOpen) {
            clear(report);
            const n = s.missingTextures.length;
            const list = h("ul", { class: "max-h-[50dvh] space-y-1 overflow-y-auto break-all rounded-lg bg-black/30 p-3 font-mono text-[12px] text-ink-2" });
            for (const m of s.missingTextures) {
                list.append(h("li", {}, h("span", { class: "text-warn" }, `[${m.kind}] `), `${m.material}: `,
                    h("a", { href: m.url, target: "_blank", rel: "noopener", class: "focus-ring underline decoration-line-strong" }, decodeURI(m.url))));
            }
            report.append(modalCard("Missing textures", "max-w-2xl",
                panelHeader(`${n} missing texture${n === 1 ? "" : "s"}`, "Close", () => app.setTextureReportOpen(false)),
                h("p", { class: "text-[13px] leading-relaxed text-ink-2" },
                    "These texture files were not found on the host, so those parts are drawn without colour. File paths on the web are case-sensitive: a folder named \"TEX\" is not the same as \"tex\"."),
                list));
        }
        fatal.classList.toggle("hidden", s.phase !== "fatal");
        if (s.phase === "fatal") {
            clear(fatal);
            fatal.append(h("p", { class: "max-w-md text-[15px] leading-relaxed text-ink-2" }, s.fatalMessage),
                h("button", { type: "button", class: PRIMARY_BTN, onclick: () => window.location.reload() }, icon(RotateCw, 16), "Try again"));
        }
    };
    render(app.store.get());
    app.store.subscribe(render);
}
