/** Width from which panels float beside the view instead of rising from the bottom (SPEC §12). */
export const WIDE = window.matchMedia("(min-width: 768px)");

/**
 * Swipe-down-to-close for a bottom sheet (phones). The gesture starts on `handleArea` (the sheet's
 * top bar); buttons inside it keep working. Does nothing on wide screens.
 */
export function addSwipeToClose(handleArea: HTMLElement, sheet: HTMLElement, close: () => void): void {
    let startY: number | null = null;
    handleArea.addEventListener("pointerdown", e => {
        if (WIDE.matches || (e.target as Element).closest("button, input, select, a")) return;
        startY = e.clientY;
        handleArea.setPointerCapture(e.pointerId);
        sheet.style.transition = "none";
    });
    handleArea.addEventListener("pointermove", e => {
        if (startY === null) return;
        sheet.style.transform = `translateY(${Math.max(0, e.clientY - startY)}px)`;
    });
    const end = (e: PointerEvent): void => {
        if (startY === null) return;
        const dy = e.clientY - startY;
        startY = null;
        sheet.style.transition = "";
        sheet.style.transform = "";
        if (dy > 90) close();
    };
    handleArea.addEventListener("pointerup", end);
    handleArea.addEventListener("pointercancel", end);
}
