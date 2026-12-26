# MediaPipe runtime assets

Kinora uses the pinned `@mediapipe/tasks-vision` **0.10.32** package and the Pose Landmarker **Lite / float16 / version 1** task model. The same shared adapter is used by therapist reference recording, patient calibration, live exercise assessment and its target overlay.

## Same-origin delivery

`config/mediapipe-assets.json` is the single version and path manifest. `npm ci` runs `scripts/sync-mediapipe-assets.mjs` through `postinstall`; `predev` and `prebuild` run it again. The script rejects a package-version mismatch, copies the package's SIMD and non-SIMD loader/binary pairs without modification into `public/vendor/mediapipe/0.10.32/`, and checks the model SHA-256 before completing. This makes the files available to local development and Vercel builds without runtime CDN/model downloads. Keep the dependency and manifest versions aligned when intentionally upgrading.

| Asset | Source | SHA-256 |
| --- | --- | --- |
| `vision_wasm_internal.js` | `@mediapipe/tasks-vision@0.10.32/wasm` | `6f6b86509cf9e163ea1cfec7edc8cf53732699c04781e4c21c557c1ba402310e` |
| `vision_wasm_internal.wasm` | `@mediapipe/tasks-vision@0.10.32/wasm` | `cb3ec20026a9aecc2a81a93c25630ceb5389297ddb7a5f0bd61dd09cde606b9b` |
| `vision_wasm_nosimd_internal.js` | `@mediapipe/tasks-vision@0.10.32/wasm` | `9f8fc960e363f0fb2f42f7937b97ae9cf9a5630490f71031fa90caa9bb121938` |
| `vision_wasm_nosimd_internal.wasm` | `@mediapipe/tasks-vision@0.10.32/wasm` | `924274fcd5ac8985f6570a8573e7971b7bd2d580ba1b8f3beb0ba8f95db6347c` |
| `pose_landmarker_lite.task` | Google MediaPipe model storage, `pose_landmarker_lite/float16/1` | `59929e1d1ee95287735ddd833b19cf4ac46d29bc7afddbbf6753c459690d574a` |

The model digest and exact 5,777,746-byte version 1 artifact match the value shown for the official Google Storage artifact in the linked [Pose Landmarker Lite model card](https://huggingface.co/litert-community/MediaPipe-PoseLandmarker-Lite). The model card states Apache-2.0. The pinned npm package declares Apache-2.0 in its package metadata; the upstream MediaPipe repository's license text is retained at `third_party/mediapipe/0.10.32/LICENSE`. Google's MediaPipe maintainers have also stated that the Web SDK and models (unless otherwise noted) use Apache-2.0 in [upstream licensing clarification #6355](https://github.com/google-ai-edge/mediapipe/issues/6355); a separate answer identifies the versioned Pose task model as Apache-2.0 in [#6306](https://github.com/google-ai-edge/mediapipe/issues/6306).

## CSP

All MediaPipe script elements, model/WASM fetches and workers use same-origin routes. `script-src-elem` explicitly allows `'self'`; `connect-src` and `worker-src` include `'self'`. No jsDelivr or Google Storage origin is required at runtime. `wasm-unsafe-eval` remains in `script-src` for WebAssembly compilation, while general `unsafe-eval` remains development-only. Vercel Analytics keeps its separately gated exact script origin.
