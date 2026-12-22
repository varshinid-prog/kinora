# Kinora agent instructions

Kinora is a two-person, 48-hour prototype for physiotherapist-guided home rehabilitation. It focuses on patient-specific movement constraints and confidence-aware assessment; it does not diagnose or prescribe. No official tagline is selected; use `lib/brand.ts` and `NEXT_PUBLIC_PRODUCT_DESCRIPTION` rather than hardcoding one.

## Before work
- Read `PROJECT_SPEC.md`, `docs/ARCHITECTURE.md`, `docs/CONTRACTS.md`, and `docs/DESIGN_SYSTEM.md` before changing product code. Read the relevant workstream and database/testing docs as needed.
- Never assume whether the user is Developer 1 or Developer 2. Proceed only with shared-foundation work until the user assigns a workstream.
- Inspect `git status` and existing code before editing. Keep changes focused and coordinate shared-file changes.

## Architecture and ownership
- Next.js App Router, strict TypeScript, React and Tailwind. Keep browser-only pose/3D code in client components and dynamically isolate it from SSR.
- Movement modules under `lib/pose`, `lib/biomechanics`, `lib/motion`, and `lib/twin` must remain independent of auth and persistence. Platform services under `lib/services` and `lib/supabase` consume only shared contracts.
- Developer 1 owns movement intelligence/digital twin directories; Developer 2 owns `app`, platform, data and shared UI. See `docs/TEAM_SPLIT.md`.
- Shared contracts in `types/` are versioned. Do not silently change schemas; coordinate and update `docs/CONTRACTS.md`.

## Product and safety
- Shoulder abduction is the first end-to-end exercise. Do not let secondary exercises or stretch goals block it.
- No raw video storage/upload. Treat skeletal and rehabilitation data as sensitive. Never expose service credentials or permit users to self-assign privileged roles.
- Low confidence means pause assessment, not guess. Discomfort means stop coaching and offer clinician contact. Never assert an exercise is safe or diagnose.
- Never fabricate functionality, data, measurements, test results, deployments or clinical validation. Label synthetic demo data clearly.

## Engineering and design
- Use existing tokens and primitives from `docs/DESIGN_SYSTEM.md`; inspect them before creating UI. No generic template patterns or unnecessary dependencies.
- Build responsive layouts with semantic accessible controls, visible focus, explicit loading/empty/error states, reduced-motion support and no unintended horizontal scroll. Button labels must not wrap.
- Keep pose inference out of frequent React rerenders. Reserve geometry for camera/3D media to avoid layout shift.
- Add meaningful tests for changed behaviour. Before completion run relevant tests, lint, typecheck and production build; report exact results. Do not claim a command passed if it was not run.
- Update `PROGRESS.md` and architecture/contracts docs when implementation boundaries change.

## Definition of done
Focused implementation, updated contracts/docs where needed, tested relevant paths, checked security/privacy and clinical limitations, and reported verified results plus remaining limitations.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
