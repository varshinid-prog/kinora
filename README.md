# Kinora

Kinora is a physiotherapist-guided rehabilitation prototype exploring patient-specific movement constraints, confidence-aware assessment, skeletal movement capture and a functional digital twin. It is not a clinical system and does not diagnose or determine exercise safety. The product description is centrally configurable; no official tagline has been selected.

## Foundation status
The repository is in shared-foundation Phase 0. The current page is an honest project foundation screen. Portal flows and camera assessment are not implemented. A Kinora Supabase project and initial RLS migration are configured; user-facing authentication, role provisioning, application persistence, and Vercel deployment remain pending.

## Stack
Next.js App Router, React, strict TypeScript, Tailwind CSS, ESLint, Vitest, Zod, and Supabase SSR/client libraries. Planned/deferred: MediaPipe Tasks Vision, Three.js/React Three Fiber, Recharts, a motion library, Playwright and accessible shared UI primitives. Add only when workstream implementation needs them and coordinate package changes.

## Local development
Requires Node.js LTS and npm.

```sh
npm ci
cp .env.example .env.local
npm run dev
```

Then open `http://localhost:3000`. Current page does not require credentials.

```sh
npm run lint
npm run typecheck
npm test
npm run build
npm start
```

## Structure
`app/` routes and global styles; `types/` vendor-independent shared data contracts; `lib/` pure/platform services; `components/` user-interface modules; `tests/` test layers; `supabase/migrations/` SQL changes; `docs/` architecture, design and collaboration details.

## Documentation
Start with `AGENTS.md`, `PROJECT_SPEC.md`, then `docs/ARCHITECTURE.md`, `docs/CONTRACTS.md`, `docs/DESIGN_SYSTEM.md`, `docs/TEAM_SPLIT.md`, `docs/DEVELOPMENT_PLAN.md`, `docs/DATABASE.md`, `docs/TESTING.md`, `docs/DEPLOYMENT.md`, `docs/DECISIONS.md`, `docs/INTEGRATION_EXAMPLES.md`, `docs/PROMPT_DEV1.md` and `docs/PROMPT_DEV2.md`.

## Collaboration
`main` is the deployable shared foundation. Proposed work branches are `feature/movement-engine` and `feature/platform`; no role is assigned by this repo. Coordinate shared contract/config changes, use small commits and merge reviewed work without force-pushing.

`.github/workflows/ci.yml` runs install, lint, typecheck, tests and build on the foundation and feature branches and on pull requests into `main`.

GitHub repository: <https://github.com/varshinid-prog/kinora>. The local directory may remain named `rehabtwin`; an optional rename to `kinora` can be done after Codex no longer depends on this workspace path.

## Privacy and prototype limits
Camera estimates are view-dependent; no raw video should be uploaded or stored. Movement rules are not clinically validated and cannot infer pain, muscle activation, tissue damage or safety. Use fictional demonstration data and follow professional guidance.
