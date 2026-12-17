import type { AppActions } from "../app/actions";
import { mountCharacterPanel } from "./characterPanel";
import { mountCorners } from "./corners";
import { mountDialogs } from "./dialogs";
import { mountLightPanel } from "./lightPanel";
import { mountNameOverlay } from "./nameOverlay";
import { mountOpenDialogs } from "./openDialogs";
import { mountSheetDialogs } from "./sheetDialogs";
import { mountToasts } from "./toasts";
import { mountToolbar } from "./toolbar";

/** Mounts every UI component into #app (all DOM; never touches Babylon). */
export function mountUi(root: HTMLElement, app: AppActions): void {
    // Mount order = keyboard Tab order: toolbar, name + outfits, then the corner texts.
    mountToolbar(root, app);
    mountNameOverlay(root, app);
    mountCorners(root, app);
    mountToasts(root, app);
    mountCharacterPanel(root, app);
    mountLightPanel(root, app);
    mountSheetDialogs(root, app);
    mountOpenDialogs(root, app);
    mountDialogs(root, app);
}
