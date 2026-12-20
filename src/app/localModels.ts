import type { LocalFileSet, LocalModelFile } from "../loaders/localFiles";
import { filesFromDataTransfer, filesFromList, isZip, modelFolder } from "../loaders/localFiles";
import { loadLocalModelContainer } from "../loaders/modelLoader";
import { ViewerMaterialBuilder } from "../loaders/viewerMaterialBuilder";
import { createCharacterMaterialCallback } from "../rendering/materials";
import type { LoadingStatus } from "./loadingStatus";
import type { ViewerScene } from "../scene/viewerScene";
import type { Character } from "../shared/types";
import type { CharacterLoader } from "./characterLoader";
import type { Look } from "./look";
import { clearHash } from "./router";
import type { AppState } from "./state";
import type { Store } from "./store";
import type { Toaster } from "./toaster";

/** SPEC §8: warn above ~300 MB unpacked on phones/tablets. */
const MOBILE_WARN_BYTES = 300 * 1024 * 1024;

const mb = (n: number): string => `${Math.round(n / 1024 / 1024)} MB`;

/** A Character-shaped entry for a local model, so the rest of the app treats it like any other. */
function localCharacter(model: LocalModelFile): Character {
    const file = model.path.slice(model.path.lastIndexOf("/") + 1);
    const name = file.replace(/\.(pmx|pmd|bpmx|vrm)$/i, "");
    const entry = { id: 0, name, weaponType: "", element: "", gender: "", rarity: 0, directory: `local:${model.path}`, image: "", pmx: file };
    return { key: `Local/${model.path}`, game: "Local", base: entry, outfits: [{ entry, label: "Local model", isDefault: true }], aliases: [] };
}

/**
 * 📂 Open local model (SPEC §8): .zip (unpacked in memory), .bpmx and .vrm on every device, plus
 * folders and loose files on desktop. Everything stays on the device; nothing is uploaded.
 */
export class LocalModels {
    private _set: LocalFileSet | null = null;

    public constructor(
        private readonly _viewer: ViewerScene,
        private readonly _loading: LoadingStatus,
        private readonly _look: Look,
        private readonly _store: Store<AppState>,
        private readonly _toaster: Toaster,
        private readonly _upstream: CharacterLoader,
        private readonly _mobile: boolean,
        private readonly _onShown: () => void
    ) {}

    /** Files from a picker (zip, bpmx, loose model files, or a whole folder). */
    public async openFiles(list: readonly File[]): Promise<void> {
        if (list.length === 0) return;
        try {
            const set = await this._collect(list);
            if (set) this._present(set);
        } catch (err) {
            this._fail(err);
        }
    }

    /** Drop onto the page. The DataTransfer must be read before the event handler returns. */
    public openDrop(dt: DataTransfer): void {
        const pending = filesFromDataTransfer(dt);
        void pending.then(files => this.openFiles(files), (err: unknown) => this._fail(err));
    }

    /** Pick one model when the set holds several (SPEC §8). */
    public choose(path: string): void {
        const set = this._set;
        const model = set?.models.find(m => m.path === path);
        this._store.set({ localChoice: null });
        if (set && model) void this._load(set, model);
    }

    public cancelChoice(): void {
        this._set = null;
        this._store.set({ localChoice: null });
    }

    private async _collect(list: readonly File[]): Promise<LocalFileSet | null> {
        const zips = list.filter(isZip);
        if (zips.length > 0) {
            const zip = zips[0];
            if (!zip) return null;
            if (zips.length > 1 || list.length > 1) this._toaster.show("info", `Opening ${zip.name} only — one zip at a time.`);
            // Zip support (fflate) is loaded on first use.
            const { filesFromZip, zipUnpackedSize } = await import("../loaders/zipFiles");
            const data = new Uint8Array(await zip.arrayBuffer()); // read once (phones are short on memory)
            if (this._mobile) {
                const size = zipUnpackedSize(data);
                if (size > MOBILE_WARN_BYTES && !window.confirm(`${zip.name} is ${mb(size)} when unpacked. Large models can crash the browser on phones and tablets. Open it anyway?`)) return null;
            }
            this._loading.displayLoadingUI();
            this._loading.setSubject(zip.name, "");
            this._loading.setProgress("Unpacking zip…", 5);
            try {
                return await filesFromZip(zip.name, data);
            } finally {
                this._loading.hideLoadingUI();
            }
        }
        const total = list.reduce((n, f) => n + f.size, 0);
        if (this._mobile && total > MOBILE_WARN_BYTES && !window.confirm(`These files are ${mb(total)}. Large models can crash the browser on phones and tablets. Open them anyway?`)) return null;
        const top = list[0]?.webkitRelativePath.split("/")[0];
        return filesFromList(list, top || list[0]?.name || "Local files");
    }

    private _present(set: LocalFileSet): void {
        if (set.models.length === 0) {
            this._toaster.show("error", `No model found in ${set.label}. Expected a .pmx, .pmd, .bpmx or .vrm file.`);
            return;
        }
        this._set = set;
        const first = set.models[0];
        if (set.models.length === 1 && first) {
            void this._load(set, first);
            return;
        }
        this._store.set({ localChoice: { label: set.label, paths: set.models.map(m => m.path) } });
    }

    private async _load(set: LocalFileSet, model: LocalModelFile): Promise<void> {
        this._upstream.cancel(); // a character still loading must not replace this model
        const character = localCharacter(model);
        const settings = this._look.preview(undefined);
        const builder = new ViewerMaterialBuilder();
        builder.prepare([]);
        builder.afterBuildSingleMaterial = createCharacterMaterialCallback(() => settings.alphaMode);

        this._store.set({ isLoading: true, panelOpen: false });
        this._loading.displayLoadingUI();
        this._loading.setSubject(character.base.name, "");
        this._loading.setAccentColor("Universal");
        this._loading.setProgress("Loading local model…", 0);
        this._look.holdQuality();
        try {
            if (model.kind === "vrm") {
                // glTF loader is loaded on the first VRM (ADR 0004).
                const vrm = await import("../loaders/vrm");
                const data = new Uint8Array(await model.file.arrayBuffer());
                const info = vrm.readVrmInfo(data);
                if (info.title) character.base.name = info.title;
                const container = await vrm.loadVrmContainer(data, this._viewer.scene, p => this._loading.setProgress("Loading VRM model…", p));
                this._viewer.showVrm(container, vrm.vrmPlacement(info));
                // Count of toon-shaded materials, read by the smoke test (scripts/smoke.mjs).
                document.body.dataset.vrmToon = String(vrm.applyVrmToon(container, info.toon, this._viewer.dirLight));
            } else {
                const container = await loadLocalModelContainer({
                    file: model.file,
                    kind: model.kind,
                    rootUrl: modelFolder(model),
                    referenceFiles: set.files,
                    scene: this._viewer.scene,
                    materialBuilder: builder,
                    onProgress: p => this._loading.setProgress("Loading local model…", p)
                });
                this._viewer.showModel(container);
            }
        } catch (err) {
            this._store.set({ isLoading: false });
            this._loading.hideLoadingUI();
            this._fail(err, model.path);
            return;
        }
        this._set = null; // the textures are on the GPU now; let the file data be freed
        this._look.useModelOverride(undefined);
        this._look.holdQuality();
        this._onShown();
        const missing = [...builder.missingTextures];
        this._store.set({ current: { character, outfitIndex: 0 }, missingTextures: missing, isLoading: false, textureReportOpen: false, outfitIcons: {} });
        if (missing.length > 0) console.warn(`[textures] ${model.path}: ${missing.length} missing`, missing);
        clearHash();
        this._viewer.afterNextRender(() => this._loading.hideLoadingUI());
    }

    private _fail(err: unknown, what = "the files"): void {
        console.error("Local model failed:", err);
        const reason = err instanceof Error ? err.message : String(err);
        this._toaster.show("error", `Couldn't open ${what}. ${reason}`);
    }
}
