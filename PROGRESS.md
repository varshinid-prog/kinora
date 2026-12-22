# Kinora project progress

**Phase:** Developer 2 milestone 1 — authenticated platform foundation, on `feature/platform`. No movement-engine implementation is included.

## Completed
- Renamed product identity and npm package to Kinora; neutral product description is centralized in `lib/brand.ts` and `NEXT_PUBLIC_PRODUCT_DESCRIPTION`.
- Added Kinora favicon, Open Graph/Twitter metadata and preview asset. Preserved provisional warm-neutral/teal system; did not select a tagline.
- Added `@supabase/ssr` browser/server initialization boundaries and public configuration checks. Local `.env.local` contains the Kinora URL/publishable key and is ignored by Git.
- Created hosted Supabase project `kinora` in Mumbai (`ap-south-1`), ref `jlvhwsnhyisbdengnlnj`.
- Applied migration `20261222175738_kinora_foundation`; confirmed nine tables, expected constraints, all RLS enabled, and remote migration history.
- Added implementation-ready Developer 1/2 prompts, explicit pseudocode integration examples, and GitHub Actions CI workflow.
- Implemented server-side password sign-in, Supabase SSR cookie refresh, trusted `profiles.role` lookup, and therapist/patient route gates. Public registration and role selection are absent.
- Added branded login and role-specific workspace shells with configuration, account-provisioning, service-error, pending, and route-loading states.
- Added role routing and credential validation tests. Existing patient/session workflows remain explicitly out of scope for this milestone.
- Configured Git remote `origin` to `https://github.com/varshinid-prog/kinora.git`; remote was confirmed empty before initial push.
- Committed the complete foundation on `main` as `a0e2173` (`Initialize Kinora shared foundation`).

## Hosting and branches
- Latest foundation handoff commit is pushed to `main` on `https://github.com/varshinid-prog/kinora`.
- Vercel project `kinora` is created and locally linked. Production deployment is ready and publicly reachable at `https://kinora-eight-gamma.vercel.app`; anonymous HTTP returned 200 and the Kinora page and metadata were confirmed. Preview deployments remain protected by Vercel Authentication.
- Public runtime variables are configured in Development, Preview, and Production. `NEXT_PUBLIC_SITE_URL` points at the production alias.
- Vercel Git auto-deploy is not connected: the Vercel account needs GitHub added as a login connection before the repository can be linked. CLI deployment works.
- Feature branches `feature/movement-engine` and `feature/platform` are pushed from the latest foundation handoff commit. Developer 2 is now working on `feature/platform`.
- No Supabase users are provisioned. Trusted account/profile creation and signed-in/RLS isolation tests remain pending; the app does not include signup or a privileged provisioning endpoint.

## Known limitations
- Supabase migration was applied through authenticated MCP because Supabase CLI could not create `~/.supabase` in this sandbox. Remote schema/migration catalog is verified; cross-user RLS behavior needs safe fictional accounts.
- Supabase Auth Site URL and redirect allowlist still need the deployment origin and local origin; configure only after deciding account provisioning and email delivery.
- The foundation page remains intentionally minimal. No movement feature, patient portal or therapist portal is claimed as implemented.
- Local folder remains `/Users/varshinid/Downloads/rehabtwin` to preserve the active Codex workspace; an optional rename to `kinora` can be done later.

## Verification
- Node 24.18.0; npm 11.16.0; Git 2.52.0.
- Platform milestone verification: `npm run typecheck`, `npm run lint`, `npm test` (10 passed across 4 files), and `npm run build` passed. Production-start smoke check confirmed `/login` responds 200 and unauthenticated `/therapist` and `/patient` return 307 to `/login`.
- Browser inspection confirmed the branded, labelled mobile sign-in form and no public registration/role picker. No signed-in user path could be exercised because the Supabase project has no Auth users.
- Production local smoke check served branded page, manifest and 1200×630 PNG preview; browser confirmed Kinora metadata and no horizontal overflow at 320px and 1440px.
- `.env.local`, `node_modules`, `.next`, `.vercel`, `supabase/.temp` and `supabase/.branches` are ignored.
- GitHub repository `varshinid-prog/kinora` is public, default branch `main`; `git ls-remote` confirmed `main` and both feature branches point to the latest commit.
- Development-server watcher limits may produce `EMFILE` in this sandbox; the user separately confirmed local Mac dev server works. Do not alter its normal `next dev` script for the sandbox.

## Developer 2 milestone 2 — patient and prescription workflow
- Added therapist-owned patient create/edit flows with affected side and bounded rehabilitation notes. Account linkage remains administrator managed by database policy and trigger.
- Added shoulder abduction authoring and assignment with client/server validation, patient instructions, prescribed range, tempo and movement quality rules. The saved exercise and active prescription are persisted through authenticated Supabase SSR under existing RLS.
- Added therapist overview, patient list/detail, exercise library and open concern views, plus patient exercise plan/detail. Empty, unavailable and pending-engine states are explicit; no mock patient or session data is displayed.
- Added migration `20261222194122_milestone2_workflows.sql` and applied it to the existing project. Security advisor returned no findings. The shared contracts were not changed. Existing interfaces expose MotionRecorder, DigitalTwinViewer and LiveExerciseSession; no PatientCalibration interface is present.
- Added schema validation tests and `docs/DEMO_ACCOUNT_SETUP.md` with dashboard provisioning steps. Auth users remain absent; authenticated cross-user/RLS browser checks are still pending those synthetic accounts.
- Verification: `npm run typecheck`, `npm run lint`, `npm test` (13 tests across 5 files), and `npm run build` passed. Live signed-in workflow and responsive browser checks remain unverified without provisioned accounts.
