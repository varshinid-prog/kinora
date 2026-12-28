# Kinora deployment and release runbook

This runbook prepares the existing Vercel project for an owner-operated manual production release. It does not authorize or perform a production deployment. Current integration work is on `feature/final-integration`; the project production branch is expected to be `main`, which must be verified in Vercel before release.

## Origins and current state

- Local development: `http://localhost:3000`; sign in at `/login`.
- Intended production origin: `https://kinora-rehab.vercel.app`.
- Previous Auth allowlist host: `https://kinora-eight-gamma.vercel.app` (it returned Vercel `404: NOT_FOUND` during this audit).

On 2026-12-28 the new HTTPS hostname resolved and served a Vercel page, but its current response was the old “PROJECT FOUNDATION” site, not the integrated application at `6d5ce2a`. The previous host returned Vercel `404: NOT_FOUND`. The Vercel dashboard session was signed out and the Vercel CLI is not installed, so project-domain attachment, the production branch, deployment source, environment scopes and provider settings could not be inspected. The previous host remains in Supabase's Auth redirect allowlist, but it is not currently verified as a working app domain. Treat production as not ready until the owner signs in to Vercel, confirms the existing `kinora` project owns the new alias, verifies its Production branch and environment configuration, and reviews the integrated build on a protected preview. No deployment was started.

The app's origin helper uses `NEXT_PUBLIC_SITE_URL` when configured, falls back to `https://kinora-rehab.vercel.app` in production, and keeps `http://localhost:3000` as the development fallback. The local `.env.example` remains set to localhost. Canonical metadata, Open Graph/Twitter images, sitemap and robots sitemap URL derive from this origin.

## Required Vercel environment variables

Set these in the existing Vercel project, without pasting their values into Git, chat or this document:

| Variable | Requirement | Production setting |
| --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | Required | `https://kinora-rehab.vercel.app` |
| `NEXT_PUBLIC_SUPABASE_URL` | Required | Existing Kinora project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Required | Existing project's publishable key |
| `NEXT_PUBLIC_PRODUCT_DESCRIPTION` | Optional brand copy override | Use the current approved neutral description or leave the app default |
| `NEXT_PUBLIC_ENABLE_VERCEL_ANALYTICS` | Optional; leave false/unset unless the Vercel Analytics integration is configured and consent gating is tested | `false` or unset by default |
| `LLM_API_KEY` | Optional future server-only concern summarisation; not required by this release | Do not add unless that feature is approved and used |

The legacy `NEXT_PUBLIC_SUPABASE_ANON_KEY` is only a compatibility fallback if the publishable key is unavailable; prefer `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. No Supabase service-role or secret key is required or permitted in client-visible configuration. `NEXT_PUBLIC_*` values are intentionally included in browser code, so only the URL and publishable key belong there.

## Supabase project and Auth configuration

The existing `kinora` project is `jlvhwsnhyisbdengnlnj`, region `ap-south-1`, status `ACTIVE_HEALTHY`. Remote migration history matches all nine tracked migration files through `20261226182540_assignment_retry_serialization`. All nine exposed `public` tables have RLS enabled and nonzero policies: concerns 3, digital_twins 4, exercises 2, patients 3, prescriptions 4, profiles 2, reference_motions 2, repetitions 2, sessions 3. Prior real-auth and RLS isolation checks are documented in `docs/TESTING.md`; do not treat the dashboard table counts as an ownership test.

On 2026-12-28, in the authenticated Supabase dashboard, the Auth Site URL was changed to `https://kinora-rehab.vercel.app`. The redirect allowlist now retains `http://localhost:3000/` and `https://kinora-eight-gamma.vercel.app`, and includes `https://kinora-rehab.vercel.app/**`. The previous host is intentionally retained during the transition. The current password sign-in flow does not use email-link redirects; the allowed routes cover future approved Auth callbacks without opening wildcard access to other Vercel projects. Do not add `*.vercel.app/**`.

Before release, re-open **Authentication → URL Configuration** and verify the Site URL and all three redirect entries. The Supabase project remains on Free; leaked-password protection is unavailable on that plan and was not enabled or upgraded.

## Build and manual deployment process

1. In Vercel, open the existing `kinora` project. Confirm the linked Git repository is `varshinid-prog/kinora`, the Production Branch is `main`, the Framework Preset is Next.js, and the Node.js version is supported by the locked Next.js version. The Vercel account was signed out during this audit, so these project settings still require owner verification.
2. In **Settings → Domains**, confirm `kinora-rehab.vercel.app` is assigned to this same project. If the previous host `kinora-eight-gamma.vercel.app` is still assigned, keep it until the new deployment and Auth flow pass smoke checks. Public DNS/HTTPS resolution alone does not prove that an alias is attached to the intended project or source deployment.
3. In **Settings → Environment Variables**, verify the variables above and their Production/Preview/Development scopes. Use `NEXT_PUBLIC_SITE_URL=http://localhost:3000` for Development and the exact production origin for Production. Use a preview origin for Preview if a preview Auth flow needs redirects; do not use a broad wildcard. Environment values are captured at build time, so redeploy after changing them.
4. Before merging, create/review a protected Preview deployment from the approved integration commit. Vercel's Dashboard supports inspecting a deployment's source commit, build logs, resources and unique preview URL. Verify the preview is the integrated application—not the “PROJECT FOUNDATION” page—and do the browser, CSP, Auth, data-ownership and physical acceptance checks there.
5. The repository checks are `npm ci`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, followed by `npm start -- --port 3001` for a local production smoke test. Vercel's install command should be `npm ci`; its build command should be `npm run build`. `prebuild` copies/verifies the pinned MediaPipe assets. Do not deploy this feature branch to production.
6. After both developers approve and the owner manually merges the approved integration into `main`, use the Vercel Dashboard **Deployments** view to inspect the commit and deployment environment. If the project is configured for staged/manual promotion, promote only the verified deployment and confirm the dialog's assigned domains. If the project automatically assigns production domains on pushes to `main`, account for that before merging; the merge itself can trigger a production deployment.
7. Verify the deployment's source commit and check the smoke-test list below. Record the deployment URL and time in the release notes. Keep the previous successful deployment available for rollback.

Vercel's current supported manual promotion and rollback flows are documented in [Promoting Deployments](https://vercel.com/docs/deployments/promoting-a-deployment), [Managing Deployments](https://vercel.com/docs/deployments/managing-deployments), and [Instant Rollback](https://vercel.com/docs/instant-rollback). A rollback reassigns production traffic to a prior deployment; it does not rebuild environment variables, so re-check Auth URL and environment settings after rollback.

## Production smoke checks

- `/`, `/faq`, `/privacy`, `/terms`, `/login`, `/robots.txt`, `/sitemap.xml`, `/favicon.svg`, `/apple-icon.png`, `/branding/kinora-social.png`, and `/manifest.webmanifest` return the expected page/asset status.
- The canonical URL, `og:url`, Open Graph/Twitter image URLs, sitemap entries and `robots.txt` sitemap point at `https://kinora-rehab.vercel.app`.
- `/patient`, `/therapist`, `/search`, and `/dev/movement*` are not indexable. Unauthenticated patient/therapist routes require sign-in. Development movement harness routes return 404 in production; development telemetry is compiled behind development-only guards.
- The Supabase Auth URL configuration accepts the exact production origin while localhost and the previous host remain allowlisted. Sign in afresh with the fictional therapist and patient accounts and confirm roles/workspaces; the account rows being confirmed is not by itself proof that password sign-in works.
- All `vendor/mediapipe/0.10.32` WASM/loader and pose-model assets return 200 from the new same-origin deployment. CSP includes the required same-origin script, connect and worker sources without CDN wildcards.
- Confirm the browser requests no raw-video upload and the app shows the camera locally. Camera requires HTTPS in production (localhost is permitted during local development).
- Reject optional cookies and confirm Vercel Analytics does not load. With explicit optional-consent and a verified configured provider, confirm analytics loads only on the allowlisted public routes.
- Exercise the existing row-ownership test cases with authenticated accounts. RLS stays enabled. Do not substitute an anonymous browser or simulated JWT claims for signed-in ownership verification.
- Check the custom 404, privacy and terms. There is no public email/telephone contact link or published support contact; the legal drafts explicitly disclose that the owner has not established one. Do not treat this draft or any release as clinical validation.

## Rollback and recovery

If the new production deployment fails after promotion, use Vercel's **Instant Rollback** from the project overview or Deployments page to restore the previous eligible production deployment, then verify the old and new aliases, Supabase Site URL/allowlist and login behavior. On the Hobby plan, Vercel documents rollback to the immediately previous production deployment. Preserve the failing deployment logs for debugging and fix forward on the integration branch. Do not remove the old domain until the owner confirms the new deployment is stable.

Database changes are not part of this release. If a later approved migration is needed, compare local and remote migration history first, review the migration, and use a forward corrective migration for production data. Never reset the remote database. No production deployment or clinical validation is claimed by this branch.
