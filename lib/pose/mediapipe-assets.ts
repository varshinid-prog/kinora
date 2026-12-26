import manifest from "@/config/mediapipe-assets.json";

export const MEDIAPIPE_VERSION = manifest.version;
export const MEDIAPIPE_PUBLIC_BASE = manifest.publicBase;
export const MEDIAPIPE_MODEL_ASSET_PATH = `${manifest.publicBase}/${manifest.modelFile}`;
export const MEDIAPIPE_WASM_FILES = manifest.wasmFiles;

export function getMediaPipeWasmBaseUrl(origin: string): string {
  return new URL(manifest.publicBase, origin).toString();
}
