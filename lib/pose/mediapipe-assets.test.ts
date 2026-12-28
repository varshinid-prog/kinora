import { describe, expect, it } from "vitest";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import manifest from "@/config/mediapipe-assets.json";
import {
  getMediaPipeWasmBaseUrl,
  MEDIAPIPE_MODEL_ASSET_PATH,
  MEDIAPIPE_VERSION,
  MEDIAPIPE_WASM_FILES,
} from "./mediapipe-assets";

describe("pinned MediaPipe assets", () => {
  it("keeps runtime and generated WASM assets on the pinned dependency version", () => {
    expect(MEDIAPIPE_VERSION).toBe("0.10.32");
    expect(manifest.publicBase).toBe("/vendor/mediapipe/0.10.32");
    expect(MEDIAPIPE_WASM_FILES).toEqual([
      "vision_wasm_internal.js",
      "vision_wasm_internal.wasm",
      "vision_wasm_nosimd_internal.js",
      "vision_wasm_nosimd_internal.wasm",
    ]);
    expect(getMediaPipeWasmBaseUrl("https://kinora.example")).toBe("https://kinora.example/vendor/mediapipe/0.10.32");
  });

  it("serves byte-identical SIMD and fallback files from the installed package", async () => {
    const root = process.cwd();
    const installedPackage = JSON.parse(await readFile(resolve(root, "node_modules/@mediapipe/tasks-vision/package.json"), "utf8")) as { version: string };
    expect(installedPackage.version).toBe(MEDIAPIPE_VERSION);
    const expected = new Map([
      ["vision_wasm_internal.js", "6f6b86509cf9e163ea1cfec7edc8cf53732699c04781e4c21c557c1ba402310e"],
      ["vision_wasm_internal.wasm", "cb3ec20026a9aecc2a81a93c25630ceb5389297ddb7a5f0bd61dd09cde606b9b"],
      ["vision_wasm_nosimd_internal.js", "9f8fc960e363f0fb2f42f7937b97ae9cf9a5630490f71031fa90caa9bb121938"],
      ["vision_wasm_nosimd_internal.wasm", "924274fcd5ac8985f6570a8573e7971b7bd2d580ba1b8f3beb0ba8f95db6347c"],
    ]);
    for (const file of MEDIAPIPE_WASM_FILES) {
      const bytes = await readFile(resolve(root, "public", manifest.publicBase.slice(1), file));
      expect(createHash("sha256").update(bytes).digest("hex")).toBe(expected.get(file));
    }
  });

  it("uses the exact versioned Lite model path and a pinned upstream digest", async () => {
    expect(MEDIAPIPE_MODEL_ASSET_PATH).toBe("/vendor/mediapipe/0.10.32/pose_landmarker_lite.task");
    expect(manifest.modelSource).toBe("https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task");
    expect(manifest.modelSha256).toMatch(/^[a-f0-9]{64}$/);
    const model = await readFile(resolve(process.cwd(), "public", manifest.publicBase.slice(1), manifest.modelFile));
    expect(createHash("sha256").update(model).digest("hex")).toBe(manifest.modelSha256);
  });
});
