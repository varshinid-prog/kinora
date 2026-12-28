# Kinora

Kinora is an invite-only physiotherapist-guided rehabilitation prototype. It connects a clinician-authored shoulder-abduction prescription and pose-only reference with patient calibration, browser-based movement estimates, saved sessions and therapist review. It is not a clinical system: it does not diagnose, prescribe autonomously, determine exercise safety or monitor emergencies.

## Current capabilities

- Role-gated therapist and patient workspaces backed by Supabase Auth and row-level security.
- Therapist-managed fictional patient records, shoulder-abduction prescriptions, pose-only reference capture and assignment.
- Patient camera calibration into dimensionless relative proportions, a procedural articulated 3D twin, reference playback and live actual/target skeleton overlays.
- Confidence-aware session assessment, atomic session/repetition persistence, tab-scoped retry recovery, therapist reports, progress observations and patient concerns/responses.
- Public landing, FAQ, privacy and terms drafts; public and role-aware search; system/light/dark themes; optional public-only analytics behind consent.

Raw camera video is not uploaded or stored. Pose references, relative calibration proportions, session measurements and concerns may be stored when saved. Camera estimates are view-dependent and experimental; the procedural twin is not an anatomical reconstruction. Physical webcam acceptance remains pending.

## Local development

Requires Node.js LTS and npm. Copy `.env.example` to `.env.local` and set the public Supabase project URL and publishable key for the existing Kinora project. Never place a service-role key in browser configuration.

```sh
npm ci
cp .env.example .env.local
npm run dev
```

Open `http://localhost:3000`. Camera access is supported on localhost or HTTPS. Use only fictional demo accounts and synthetic movement data; credentials are in macOS Keychain as described in `docs/DEMO_ACCOUNT_SETUP.md`.

```sh
npm run lint
npm run typecheck
npm test
npm run build
npm start
```

## Architecture

`app/` contains Next.js App Router pages, server actions and layouts. `components/site/` contains public navigation, theme/cookie preferences and public-site controls. `components/movement-engine/`, `components/digital-twin/` and `components/pose/` own browser-only camera and rendering work. `types/` is the shared contract source. `lib/services/` validates and persists workflows. `lib/supabase/` creates SSR clients using only the publishable project key; RLS is the data boundary. `supabase/migrations/` records committed database changes.

Search results for authenticated users are fetched with their SSR Supabase session and filtered by database RLS. Public search only matches a small fixed set of public pages. Search pages are `noindex`; workspaces, login and development routes are excluded from the sitemap and crawler access.

Optional Vercel Analytics is not enabled by default. It requires `NEXT_PUBLIC_ENABLE_VERCEL_ANALYTICS=true` and a user’s optional consent, and loads only on public pages. It never loads on login, search or clinical workspace pages. UTM attribution is allowlisted and stored in session storage only after optional consent.

## Project documents

Start with `AGENTS.md`, `PROJECT_SPEC.md`, `docs/ARCHITECTURE.md`, `docs/CONTRACTS.md`, `docs/DESIGN_SYSTEM.md`, `docs/DATABASE.md`, `docs/TESTING.md`, `docs/INTEGRATION_CHECKLIST.md` and `docs/DEMO_GUIDE.md`. Deployment and release steps are in `docs/DEPLOYMENT.md`. The public policy and terms pages are prototype drafts requiring owner and legal review.

## Safety and privacy limits

Use fictional demonstration data only. Calibration stores relative ratios and cannot verify absolute body dimensions. The 3D model is procedural, and phase-matched target overlays are visual guidance rather than a numerical comparison or validated assessment. Leaked-password protection is unavailable on the current Supabase Free plan. Retention, deletion and a public support contact still need owner decisions before real patient use.
