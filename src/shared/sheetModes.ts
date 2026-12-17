/** Reference sheet layouts (SPEC §7). Pure data, shared by the UI and the sheet feature. */
export type SheetMode = "design" | "4" | "8" | "16";

export const SHEET_MODES: readonly { mode: SheetMode; label: string; hint: string }[] = [
    { mode: "design", label: "Design Sheet", hint: "Front, turnaround, face and detail shots" },
    { mode: "4", label: "4 views", hint: "Front, 3/4 front, side, back" },
    { mode: "8", label: "8 views", hint: "Every 45°" },
    { mode: "16", label: "16 views", hint: "Every 22.5°" }
];
