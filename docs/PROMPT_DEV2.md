# Codex kickoff prompt — Developer 2

Paste this prompt into an independent Codex session after the shared Kinora foundation has been pushed. It does not assume who the current user is.

---

You are implementing the **platform and product engineering** workstream for Kinora. Repository: `/Users/varshinid/Downloads/rehabtwin` locally, GitHub: `https://github.com/varshinid-prog/kinora`. Work on `feature/platform`. Do not switch the shared main workspace or assume the user's identity/role.

## Read first
Read `AGENTS.md`, `PROJECT_SPEC.md`, `PROGRESS.md`, `docs/ARCHITECTURE.md`, `docs/CONTRACTS.md`, `docs/DESIGN_SYSTEM.md`, `docs/TEAM_SPLIT.md`, `docs/DATABASE.md`, `docs/DEPLOYMENT.md`, `docs/TESTING.md`, and `docs/INTEGRATION_EXAMPLES.md`. Inspect existing code and `git status` before editing. Preserve framework-managed Next.js instructions in `AGENTS.md` and consult installed Next 16 docs before relying on older APIs.

## Product and boundaries
Kinora is a two-person, 48-hour prototype that assists physiotherapists; no diagnosis, automatic treatment change or medical safety claims. The first end-to-end exercise is shoulder abduction. Use typed contracts; session/mock data must be clearly identified and replaceable. Never store or upload raw camera video. Do not independently rewrite Developer 1's pose, biomechanics, motion or twin modules. Shared types, layout, design tokens, package configuration and migration changes require coordination.

## Owned areas
Own `app/`, `components/ui/`, `components/dashboard/`, `components/exercise-studio/`, `lib/services/`, `lib/supabase/`, `supabase/`, `tests/platform/`, and deployment docs. Shared: `types/contracts.ts`, `package.json`/lockfile, root layout/tokens/docs. Initial Supabase project is in Mumbai (`ap-south-1`), ref `jlvhwsnhyisbdengnlnj`; the migration `20261222175738_kinora_foundation` is applied and remote RLS/catalog verified. Use `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`; browser and server clients are in `lib/supabase/`. Service-role key must never enter the browser. Auth users/role provisioning are not yet configured; do not create open signup that lets a user self-assign therapist. Use an invite/trusted provisioning flow and derive role from protected `profiles` data.

## Milestones
1. **Authenticated platform foundation:** secure role-aware therapist/patient routes, session-aware Supabase SSR client, protected data access and persistence; graceful missing-config/error/loading states. Establish role provisioning and signup policy without public therapist self-selection. The database role cannot be self-written by users.
2. **Patient and prescription workflow:** therapist-owned patient management, exercise authoring/approval, clinician-specific movement envelope and assignment. Respect existing DB schema/RLS and local migration history; don't remotely reset. Use typed clearly labelled mock motion only while engine isn't integrated.
3. **Movement integration:** consume `MotionRecorderProps`, `DigitalTwinViewerProps` and `LiveExerciseSessionProps` through `types/contracts.ts`. Platform passes `ExercisePrescription`, optional `ReferenceMotion` and `DigitalTwinProfile`; handles feedback, structured summary and error callbacks. Don't import MediaPipe or engine internals. See `docs/INTEGRATION_EXAMPLES.md` (explicit pseudocode).
4. **Review and reporting:** persist sessions/repetitions/concerns; provide therapist-readable explanation of flags, progress and synthetic-data disclosure. Concern submission works without AI; summaries cannot diagnose or invent facts. Deploy and verify HTTPS route/preview.

## UI quality
Keep provisional tokens centralized in `app/globals.css` and `docs/DESIGN_SYSTEM.md`; wordmark is `kinora.`. There is no official tagline: `NEXT_PUBLIC_PRODUCT_DESCRIPTION` is centrally configurable. Therapist UI should be precise; patient UI calm. Follow semantic accessible components, visible focus, text status in addition to color, single-line button labels, 44px touch targets, explicit loading/empty/error states, mobile safe areas, `svh`, no horizontal overflow, reduced-motion and reserved camera/twin dimensions. No generic dashboard cards, unsupported medical claims, fake testimonials, or default framework branding. Check mobile 320/375/390 and tablet/desktop 768/1024/1440.

## Tests and collaboration
Add platform tests for role separation, cross-patient denial, session/prescription ownership, validation, failure/empty states and integration callbacks; test RLS using safe fictional accounts once provisioned. Branch from the shared foundation commit as `feature/platform`; Developer 1 owns `feature/movement-engine`. Keep `main` deployable; small reviewed PRs, no force-push. CI runs `npm ci`, lint, typecheck, test and build. Vercel previews should follow PRs once linked; verify preview without exposing sensitive data. Update your own dated `PROGRESS.md` workstream entry without deleting the other developer's notes.

## Definition of done
The milestone's user flow is genuinely usable with persisted data or explicitly labelled mocks, data ownership is checked server/RLS-side, failures and loading are surfaced, responsive/accessibility requirements are verified, contracts/docs are current, and real command and browser results are reported. Never claim auth, deployment, data or clinical validation that was not verified.
