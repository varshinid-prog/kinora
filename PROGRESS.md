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
- Committed the complete foundation locally on `main` as `934c00e` (`Initialize Kinora shared foundation`).

## Hosting and branches
- Foundation commit `a0e2173ae1a6b3b5d79827d29e80e14d8a1eeb2a` is pushed to `main` on `https://github.com/varshinid-prog/kinora`.
- Vercel project `kinora` is created and locally linked. Production deployment is ready at `https://kinora-eight-gamma.vercel.app`; live HTML was fetched with Vercel's protection bypass and confirmed to contain the Kinora page and metadata.
- Public runtime variables are configured in Development, Preview, and Production. `NEXT_PUBLIC_SITE_URL` points at the production alias.
- Vercel Git auto-deploy is not connected: the Vercel account needs GitHub added as a login connection before the repository can be linked. CLI deployment works.
- Feature branches `feature/movement-engine` and `feature/platform` still need to be created from the final foundation commit.
- No Supabase users are provisioned. Login UX, invitation flow, trusted role provisioning, email/redirect settings and real RLS isolation tests remain for the platform workstream.

## Known limitations
- Supabase migration was applied through authenticated MCP because Supabase CLI could not create `~/.supabase` in this sandbox. Remote schema/migration catalog is verified; cross-user RLS behavior needs safe fictional accounts.
- Supabase Auth Site URL and redirect allowlist still need the deployment origin and local origin; configure only after deciding account provisioning and email delivery.
- The foundation page remains intentionally minimal. No movement feature, patient portal or therapist portal is claimed as implemented.
- Local folder remains `/Users/varshinid/Downloads/rehabtwin` to preserve the active Codex workspace; an optional rename to `kinora` can be done later.

## Verification
- Node 24.18.0; npm 11.16.0; Git 2.52.0.
- `npm install`, `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`, and `npm audit` (0 vulnerabilities) passed before the final rename/Supabase-helper additions; rerun before commit.
- Final `npm ci`, `npm run typecheck`, `npm run lint`, `npm test` (6 passed), `npm run build`, and `npm audit` (0 vulnerabilities) passed after the rename and Supabase helper changes.
- Production local smoke check served branded page, manifest and 1200×630 PNG preview; browser confirmed Kinora metadata and no horizontal overflow at 320px and 1440px.
- `.env.local`, `node_modules`, `.next`, `.vercel`, `supabase/.temp` and `supabase/.branches` are ignored.
- GitHub repository `varshinid-prog/kinora` is public, default branch `main`; local git could not update remote tracking metadata because the workspace policy restricts `.git` writes. Remote verification used `git ls-remote`.
- Development-server watcher limits may produce `EMFILE` in this sandbox; the user separately confirmed local Mac dev server works. Do not alter its normal `next dev` script for the sandbox.
