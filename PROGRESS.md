# Kinora project progress

**Phase:** Phase 0 foundation finalisation. Neither developer workstream has started or been assigned.

## Completed
- Renamed product identity and npm package to Kinora; neutral product description is centralized in `lib/brand.ts` and `NEXT_PUBLIC_PRODUCT_DESCRIPTION`.
- Added Kinora favicon, Open Graph/Twitter metadata and preview asset. Preserved provisional warm-neutral/teal system; did not select a tagline.
- Added `@supabase/ssr` browser/server initialization boundaries and public configuration checks. Local `.env.local` contains the Kinora URL/publishable key and is ignored by Git.
- Created hosted Supabase project `kinora` in Mumbai (`ap-south-1`), ref `jlvhwsnhyisbdengnlnj`.
- Applied migration `20261222175738_kinora_foundation`; confirmed nine tables, expected constraints, all RLS enabled, and remote migration history.
- Added implementation-ready Developer 1/2 prompts, explicit pseudocode integration examples, and GitHub Actions CI workflow.
- Configured Git remote `origin` to `https://github.com/varshinid-prog/kinora.git`; remote was confirmed empty before initial push.
- Committed the complete foundation on `main` as `a0e2173` (`Initialize Kinora shared foundation`).

## Hosting and branches
- Latest foundation handoff commit is pushed to `main` on `https://github.com/varshinid-prog/kinora`.
- Vercel project `kinora` is created and locally linked. Production deployment is ready and publicly reachable at `https://kinora-eight-gamma.vercel.app`; anonymous HTTP returned 200 and the Kinora page and metadata were confirmed. Preview deployments remain protected by Vercel Authentication.
- Public runtime variables are configured in Development, Preview, and Production. `NEXT_PUBLIC_SITE_URL` points at the production alias.
- Vercel Git auto-deploy is not connected: the Vercel account needs GitHub added as a login connection before the repository can be linked. CLI deployment works.
- Feature branches `feature/movement-engine` and `feature/platform` are pushed from the latest foundation handoff commit. No developer workstream has started or been assigned.
- No Supabase users are provisioned. Login UX, invitation flow, trusted role provisioning, email/redirect settings and real RLS isolation tests remain for the platform workstream.

## Known limitations
- Supabase migration was applied through authenticated MCP because Supabase CLI could not create `~/.supabase` in this sandbox. Remote schema/migration catalog is verified; cross-user RLS behavior needs safe fictional accounts.
- Supabase Auth Site URL and redirect allowlist still need the deployment origin and local origin; configure only after deciding account provisioning and email delivery.
- The foundation page remains intentionally minimal. No movement feature, patient portal or therapist portal is claimed as implemented.
- Local folder remains `/Users/varshinid/Downloads/rehabtwin` to preserve the active Codex workspace; an optional rename to `kinora` can be done later.

## Verification
- Node 24.18.0; npm 11.16.0; Git 2.52.0.
- Latest verification: `npm run typecheck`, `npm run lint`, `npm test` (6 passed), and `npm run build` passed after the hosting handoff updates. Earlier `npm ci` and `npm audit` passed after the rename and Supabase helper changes.
- Production local smoke check served branded page, manifest and 1200×630 PNG preview; browser confirmed Kinora metadata and no horizontal overflow at 320px and 1440px.
- `.env.local`, `node_modules`, `.next`, `.vercel`, `supabase/.temp` and `supabase/.branches` are ignored.
- GitHub repository `varshinid-prog/kinora` is public, default branch `main`; `git ls-remote` confirmed `main` and both feature branches point to the latest commit.
- Development-server watcher limits may produce `EMFILE` in this sandbox; the user separately confirmed local Mac dev server works. Do not alter its normal `next dev` script for the sandbox.

## Developer 1 — Movement engine

### 2026-12-23 — Milestone 1: live tracker implementation
- Added the isolated, noindex `/dev/movement` test route with start/stop/retry, mirrored video/canvas, textual tracking states, anatomical shoulder elevation estimates and measured inference-rate display. No dashboard/auth/data changes.
- Added a browser-only MediaPipe adapter that produces existing `PoseFrame` contracts, keeps estimated world coordinates separate, maps all 33 anatomical landmark names, omits invalid/out-of-frame joints and smooths valid positions without increasing confidence or filling missing joints. A lifecycle controller cancels inference, stops camera tracks and closes the model on stop, disconnection, errors and disposal, including delayed camera/model promises.
- Added pure aspect-corrected projected shoulder-angle maths relative to the torso and conservative confidence gating (weakest required joint; 0.65 threshold). Both displayed angles are withheld when the required shoulders, elbows or hips are insufficient or geometry is degenerate. This front-view prototype is not clinically validated; no repetition, compensation, prescription, view-classification, or session assessment is implemented yet.
- Shared dependency change approved for this workstream: exactly pinned `@mediapipe/tasks-vision@0.10.32` in package/lockfile; Developer 2 to review before integration. Version 1.5.0 was tested but emitted a vendor telemetry POST, so it was not retained. The final adapter downloads version-aligned WASM from jsDelivr and the versioned Lite model from Google Storage at runtime; internet is required for initial model loading. No camera frames, video or pose payloads are sent or persisted by Kinora. No contracts, root styles, migrations or platform modules were changed.
- Foundation at `489d74d`: `npm ci`, lint, typecheck, Vitest (6 tests) and production build passed before changes. Post-implementation checks: Vitest (25 total tests), lint, typecheck and production build passed; local production route served.
- Headless Chromium smoke test used the genuine MediaPipe runtime on a **prerecorded public MediaPipe example photograph as a virtual camera**, with version-matched WASM/model bytes supplied by the browser test (not a physical webcam). Confirmed visible aligned skeleton, nonempty angles and confidence/FPS, frozen-frame tracking pause, stop/cleanup and permission-denial/retry UI. Final test observed no non-GET browser requests; vendor diagnostic warnings were present. Layout checked at 320/375/390/768/1024/1440 px: no horizontal overflow, clipped/wrapped button labels or buttons below 44px.
- Remaining acceptance check: on the developer's physical camera at localhost, verify model download, live landmark alignment and anatomical left/right readings, tracking loss when obscured, start/stop/retry, camera indicator off after stop, and actual-device responsiveness. Do not start Milestone 2 until this is verified. Rates from the prerecorded fixture are not target-device performance guarantees.

### 2026-12-23 — Milestone 1 acceptance
- Developer 1 confirmed that the physical-webcam acceptance checklist passed in their local environment (user-reported). Proceeded to Milestone 2. The confirmation is not an independent physical-camera measurement by this session.

### 2026-12-23 — Milestone 2: confidence-aware abduction assessment
- Kept `types/contracts.ts`, the dependency pin, platform services, authentication, dashboards, database migrations and root styles unchanged. Read Developer 2's latest `feature/platform` at `8210ae5`, whose contract file is byte-identical to Dev 1's.
- Implemented pure projected abduction observation for anatomical left/right and simultaneous bilateral movement; torso deviation, elbow flexion (0° extended), frontal-view span/order heuristic, visibility gating and degenerate/out-of-frame rejection. Mirroring remains display-only.
- Implemented deterministic repetition phases, neutral dwell/hysteresis, complete-cycle and minimum-excursion checks, target hold/tolerance, hard ROM limit and sustained enabled torso/elbow/optional tempo compensation. Discards unfinished reps on tracking interruption, manual pause or frame gaps >350 ms; requires a new neutral start. Hard ROM compliance, target achievement and compensation events remain separate.
- Exported `LiveExerciseSession` through `components/movement-engine/index.ts` using existing props and callbacks. Stops on prescribed total dosage, patient end or discomfort, emits exactly one typed in-memory summary and releases media/model. Developer 2 owns persistence and unsaved-result handling. `components/movement-engine/README.md` documents the semantics/integration, including hard-limit enforcement even when the optional limit rule is disabled. Developer 2 should review the authoring label to reflect that distinction. Reference motion/twin comparison is not implemented.
- `/dev/movement` now exposes a clearly synthetic configurable test prescription and live assessment, diagnostics, controls and expandable typed JSON summary; no real patient data or persistence.
- Verification: baseline 25 tests, typecheck and lint passed; after implementation, 47 tests (including synthetic geometry, hysteresis, hold, rule thresholds, loss, bilateral, dosage, stop and callback errors), lint, typecheck and production build passed. Browser smoke test used genuine MediaPipe inference with a **static public-photo virtual camera** and model/WASM bytes supplied by the harness. Confirmed initial raised arm not counted, visible skeleton and estimated metrics, frozen-frame pause, camera release, resume, discomfort stop/summary, and no page errors or non-GET requests. Setup, session and expanded-summary layouts passed at 320/375/390/768/1024/1440px.
- Pending: physical moving-arm test of complete versus incomplete repetitions, holds, rule flags, interruption/reacquisition, bilateral/side accuracy and practical device responsiveness. Camera view and angles are 2D estimates and the heuristics are not clinically validated; no safety claims or clinical treatment decisions. No Milestone 3 work until user acceptance is confirmed.
