import "./styles.css";
import "./scene/sideEffects";

import { AppController } from "./app/controller";
import { startPageCounter } from "./app/pageCounter";
import { createEngine, isMobileDevice } from "./scene/engine";
import { ViewerScene } from "./scene/viewerScene";
import { mountUi } from "./ui";

/** Shows a readable error if startup itself fails (upstream index.ts:10-17). */
function showBootError(err: unknown): void {
    console.error("Boot failed:", err);
    const el = document.createElement("pre");
    el.style.cssText = "position:fixed;inset:0;color:#fff;background:#320000;padding:20px;font-size:14px;white-space:pre-wrap;z-index:99999;overflow:auto;font-family:monospace;";
    el.textContent = "The viewer could not start.\n\n" + ((err as { stack?: string })?.stack ?? String(err));
    document.body.appendChild(el);
}

function boot(): void {
    const canvas = document.getElementById("renderCanvas") as HTMLCanvasElement | null;
    const appRoot = document.getElementById("app");
    if (!canvas || !appRoot) throw new Error("index.html is missing #renderCanvas or #app");

    const isMobile = isMobileDevice();
    const engine = createEngine(canvas);
    const viewer = new ViewerScene(engine, canvas, isMobile);
    const app = new AppController(viewer, isMobile);
    // Babylon calls these while loading files; the UI draws the overlay from the store (SPEC §12.5).
    engine.loadingScreen = app.loading;
    mountUi(appRoot, app);
    // Plain status flags for automated screenshots/tests (scripts/screenshot.mjs).
    app.store.subscribe(s => {
        document.body.dataset.phase = s.phase;
        document.body.dataset.loading = String(s.isLoading);
        document.body.dataset.character = s.current ? s.current.character.base.name : "";
        document.body.dataset.missingTextures = String(s.missingTextures.length);
        document.body.dataset.canPose = String(s.canPose);
    });

    engine.runRenderLoop(() => viewer.scene.render());
    window.addEventListener("resize", () => engine.resize());

    app.start().catch(showBootError);
    startPageCounter();
}

window.addEventListener("error", e => console.error("Uncaught error:", e.error));
window.addEventListener("unhandledrejection", e => console.error("Unhandled rejection:", e.reason));

try {
    boot();
} catch (err) {
    showBootError(err);
}
