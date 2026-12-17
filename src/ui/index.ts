import type { AppActions } from "../app/actions";
import { mountCharacterPanel } from "./characterPanel";
import { mountCorners } from "./corners";
import { mountDialogs } from "./dialogs";
import { mountLightPanel } from "./lightPanel";
import { mountNameOverlay } from "./nameOverlay";
import { mountToasts } from "./toasts";
import { mountToolbar } from "./toolbar";

/** Mounts every UI component into #app (all DOM; never touches Babylon). */
export function mountUi(root: HTMLElement, app: AppActions): void {
    mountNameOverlay(root, app);
    mountCorners(root);
    mountToolbar(root, app);
    mountToasts(root, app);
    mountCharacterPanel(root, app);
    mountLightPanel(root, app);
    mountDialogs(root, app);
}
