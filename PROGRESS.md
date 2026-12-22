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

## Pending / blocked
- Push is blocked: the credential Git used was rejected because it lacks GitHub's `workflow` scope needed to push `.github/workflows/ci.yml`. Remote remains empty; local commit is intact. After refreshing GitHub auth with `workflow` scope, push `main`, verify remote SHA, then create and push both workstream branches. Never force-push.
- Vercel CLI 69.7.0 is available via `npx`, but `vercel whoami` reports logged out. User needs to complete `npx vercel@latest login`; no project was created or deployment made.
- No Supabase users are provisioned. Login UX, invitation flow, trusted role provisioning, email/redirect settings and real RLS isolation tests remain for the platform workstream.

## Known limitations
- Supabase migration was applied through authenticated MCP because Supabase CLI could not create `~/.supabase` in this sandbox. Remote schema/migration catalog is verified; cross-user RLS behavior needs safe fictional accounts.
- No Vercel project, GitHub integration, deployment URL or production variables are configured yet.
- The foundation page remains intentionally minimal. No movement feature, patient portal or therapist portal is claimed as implemented.
- Local folder remains `/Users/varshinid/Downloads/rehabtwin` to preserve the active Codex workspace; an optional rename to `kinora` can be done later.

## Verification
- Node 24.18.0; npm 11.16.0; Git 2.52.0.
- `npm install`, `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`, and `npm audit` (0 vulnerabilities) passed before the final rename/Supabase-helper additions; rerun before commit.
- Final `npm ci`, `npm run typecheck`, `npm run lint`, `npm test` (6 passed), `npm run build`, and `npm audit` (0 vulnerabilities) passed after the rename and Supabase helper changes.
- Production local smoke check served branded page, manifest and 1200×630 PNG preview; browser confirmed Kinora metadata and no horizontal overflow at 320px and 1440px.
- `.env.local`, `node_modules`, `.next`, `.vercel`, `supabase/.temp` and `supabase/.branches` are ignored.
- GitHub repository `varshinid-prog/kinora` is public, empty at inspection, default branch `main`, connected account has push permission.
- Development-server watcher limits may produce `EMFILE` in this sandbox; the user separately confirmed local Mac dev server works. Do not alter its normal `next dev` script for the sandbox.
