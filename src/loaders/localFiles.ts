/** A model file inside a local file set. */
export interface LocalModelFile {
    /** Path inside the set, e.g. "Mint/Mint.pmx". */
    path: string;
    kind: "pmx" | "pmd" | "bpmx" | "vrm";
    file: File;
}

/** Files of one local model source (zip, folder or single file), with paths preserved (SPEC §8). */
export interface LocalFileSet {
    /** Shown in the UI, e.g. the zip name. */
    label: string;
    /** Every file, with `webkitRelativePath` set to its path in the set (babylon-mmd matches textures by it). */
    files: File[];
    models: LocalModelFile[];
}

const MIME: Record<string, string> = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", bmp: "image/bmp", gif: "image/gif", webp: "image/webp", tga: "image/x-tga", dds: "image/vnd-ms.dds" };

export function extOf(path: string): string {
    const dot = path.lastIndexOf(".");
    return dot < 0 ? "" : path.slice(dot + 1).toLowerCase();
}

export function folderOf(path: string): string {
    const i = path.lastIndexOf("/");
    return i < 0 ? "" : path.slice(0, i + 1);
}

/** Wraps bytes as a File whose relative path is `path` (constructed Files have an empty one). */
export function makeFile(data: Uint8Array, path: string): File {
    const name = path.slice(path.lastIndexOf("/") + 1);
    const file = new File([data as BlobPart], name, { type: MIME[extOf(path)] ?? "" });
    Object.defineProperty(file, "webkitRelativePath", { value: path });
    return file;
}

/** Hidden/system entries that zip tools on macOS and Windows add. */
export function isJunk(path: string): boolean {
    return path.endsWith("/") || path.startsWith("__MACOSX/") || path.includes("/__MACOSX/")
        || /(^|\/)\._/.test(path) || /(^|\/)(\.DS_Store|Thumbs\.db|desktop\.ini)$/i.test(path);
}

export function modelKind(path: string): LocalModelFile["kind"] | null {
    const e = extOf(path);
    return e === "pmx" || e === "pmd" || e === "bpmx" || e === "vrm" ? e : null;
}

export function normalize(path: string): string {
    const out: string[] = [];
    for (const part of path.replace(/\\/g, "/").split("/")) {
        if (part === "" || part === ".") continue;
        if (part === "..") out.pop();
        else out.push(part);
    }
    return out.join("/").toUpperCase();
}

/**
 * Files from a folder picker or a drop. Folder entries already carry `webkitRelativePath`
 * (pickers) or are given one by `filesFromDataTransfer`; single files use their own name.
 */
export function filesFromList(list: readonly File[], label: string): LocalFileSet {
    const files: File[] = [];
    const models: LocalModelFile[] = [];
    for (const f of list) {
        const path = (f.webkitRelativePath || f.name).replace(/\\/g, "/");
        if (isJunk(path)) continue;
        if (!f.webkitRelativePath) Object.defineProperty(f, "webkitRelativePath", { value: path });
        files.push(f);
        const kind = modelKind(path);
        if (kind) models.push({ path, kind, file: f });
    }
    return { label, files, models };
}

/** Folder of a model inside its set: the root URL babylon-mmd resolves texture paths against. */
export function modelFolder(model: LocalModelFile): string {
    return folderOf(model.path);
}

export function isZip(f: File): boolean {
    return extOf(f.name) === "zip";
}

/** Reads dropped items, walking into dropped folders (Chromium, Firefox, Safari). */
export async function filesFromDataTransfer(dt: DataTransfer): Promise<File[]> {
    const entries = [...dt.items].map(i => i.webkitGetAsEntry?.() ?? null).filter((e): e is FileSystemEntry => e !== null);
    if (entries.length === 0) return [...dt.files];
    const out: File[] = [];
    const walk = async (entry: FileSystemEntry): Promise<void> => {
        if (entry.isFile) {
            const file = await new Promise<File>((res, rej) => (entry as FileSystemFileEntry).file(res, rej));
            Object.defineProperty(file, "webkitRelativePath", { value: entry.fullPath.replace(/^\/+/, "") });
            out.push(file);
        } else if (entry.isDirectory) {
            const reader = (entry as FileSystemDirectoryEntry).createReader();
            // readEntries returns at most ~100 entries per call: keep reading until empty.
            for (;;) {
                const batch = await new Promise<FileSystemEntry[]>((res, rej) => reader.readEntries(res, rej));
                if (batch.length === 0) break;
                for (const child of batch) await walk(child);
            }
        }
    };
    for (const e of entries) await walk(e);
    return out;
}
