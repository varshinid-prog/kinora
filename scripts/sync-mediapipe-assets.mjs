import { createHash } from "node:crypto";
import { copyFile, mkdir, readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const manifest = JSON.parse(await readFile(resolve(root, "config/mediapipe-assets.json"), "utf8"));
const packagePath = resolve(root, "node_modules/@mediapipe/tasks-vision/package.json");
const packageJson = JSON.parse(await readFile(packagePath, "utf8"));

if (packageJson.version !== manifest.version) {
  throw new Error(`MediaPipe asset version ${manifest.version} does not match installed package ${packageJson.version}`);
}

const targetDirectory = resolve(root, "public", manifest.publicBase.slice(1));
const packageWasmDirectory = resolve(root, "node_modules/@mediapipe/tasks-vision/wasm");
await mkdir(targetDirectory, { recursive: true });

for (const file of manifest.wasmFiles) {
  await copyFile(resolve(packageWasmDirectory, file), resolve(targetDirectory, file));
}

const modelPath = resolve(targetDirectory, manifest.modelFile);
const model = await readFile(modelPath);
const modelSha256 = createHash("sha256").update(model).digest("hex");
if (modelSha256 !== manifest.modelSha256) {
  throw new Error(`MediaPipe model checksum mismatch for ${manifest.modelFile}`);
}

console.log(`Prepared MediaPipe ${manifest.version} WASM and verified ${manifest.modelFile}`);
