import type { AppActions } from "../app/actions";
import { mountCameraPill } from "./camera/cameraPill";
import { mountCharacterPanel } from "./characterPanel";
import { mountDialogs } from "./dialogs";
import { mountTopHud } from "./hud/topHud";
import { mountRail } from "./inspector/rail";
import { mountLightPanel } from "./lightPanel";
import { mountOpenDialogs } from "./openDialogs";
import { mountSheetDialogs } from "./sheetDialogs";
import { mountToasts } from "./toasts";

/** Mounts every UI component into #app (all DOM; never touches Babylon). */
export function mountUi(root: HTMLElement, app: AppActions): void {
    // Mount order = keyboard Tab order: top HUD, tool rail, camera pill, then overlays.
    mountTopHud(root, app);
    mountRail(root, app);
    mountCameraPill(root, app);
    mountToasts(root, app);
    mountCharacterPanel(root, app);
    mountLightPanel(root, app);
    mountSheetDialogs(root, app);
    mountOpenDialogs(root, app);
    mountDialogs(root, app);
}
