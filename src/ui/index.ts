import type { AppActions } from "../app/actions";
import { mountCameraPill } from "./camera/cameraPill";
import { mountCatalog } from "./catalog/catalogPanel";
import { mountTopHud } from "./hud/topHud";
import { mountInspector } from "./inspector/inspector";
import { mountDialogs } from "./overlay/dialogs";
import { mountLibraryDialogs } from "./overlay/libraryDialogs";
import { mountLoadingOverlay } from "./overlay/loadingOverlay";
import { mountLocalDialogs } from "./overlay/localDialogs";
import { mountSheetDialogs } from "./overlay/sheetDialogs";
import { mountStartCard } from "./overlay/startCard";
import { mountToasts } from "./overlay/toasts";

/**
 * Mounts every UI component into #app (all DOM; never touches Babylon). The five zones of
 * SPEC §12: top HUD, catalog, inspector, camera pill, overlays.
 * Mount order = keyboard Tab order.
 */
export function mountUi(root: HTMLElement, app: AppActions): void {
    mountTopHud(root, app);
    mountInspector(root, app);
    mountCameraPill(root, app);
    mountStartCard(root, app);
    mountCatalog(root, app);
    mountToasts(root, app);
    mountSheetDialogs(root, app);
    mountLocalDialogs(root, app);
    mountDialogs(root, app);
    mountLoadingOverlay(root, app);
    mountLibraryDialogs(root, app); // above the loading overlay: adding models loads each one
}
