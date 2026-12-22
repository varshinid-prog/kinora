# Local setup and deployment

## Local
Requirements: supported Node.js LTS (project environment observed Node 24.18.0), npm (observed 11.16.0), Git. Run `npm ci`, `cp .env.example .env.local`, `npm run dev`; open `http://localhost:3000`. `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`, then `npm start` verify production locally. Camera access requires localhost or HTTPS. Hosts with restrictive watcher limits may fail in dev mode; production start can be used for render verification.

## Environment
`NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` are browser-safe Supabase project URL and publishable/anon key (blank for foundation). Never use service-role key in a browser or commit secrets. `LLM_API_KEY` is optional server-only future config. Foundation route runs without credentials.

## Current hosted infrastructure
GitHub target is `https://github.com/varshinid-prog/kinora` (public, default branch `main`, confirmed empty during foundation setup). Supabase project `kinora` is active in `ap-south-1` (Mumbai), ref `jlvhwsnhyisbdengnlnj`; migration version `20261222175738` is applied. `.env.local` has the project URL and public publishable key and is gitignored. `@supabase/ssr` browser/server helpers return null if either public setting is missing. Auth user provisioning and sign-in UX remain unimplemented; configure invitation/provisioning and redirect/email settings before enabling accounts. Do not offer public role selection.

The current workspace has no Vercel CLI authentication or linked Vercel project verified yet. When Vercel is connected, import `varshinid-prog/kinora`, choose Next.js and repo root, set production branch to `main`, add `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_PRODUCT_DESCRIPTION`, `NEXT_PUBLIC_SUPABASE_URL`, and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, enable PR previews, deploy preview first, inspect, then promote/verify production. Never add service-role keys unless a concrete server task requires one; if needed, use server-only storage.

Supabase Auth configuration still needs a trusted account-provisioning decision. Before creating accounts, set the Auth Site URL to the verified deployment origin, allow `http://localhost:3000/**` for local development, add only actual Kinora preview/production origins to redirect allowlists, and configure email delivery/confirmation. Disable open role-selecting signup; therapists must be invited/provisioned by a trusted administrator. Patient/therapist account role is read from protected `profiles`, never user-submitted metadata.

## Supabase CLI
The `supabase` CLI is not installed/authenticated in this environment; an `npx supabase@latest --help` attempt failed because it could not create `~/.supabase`. The migration was applied through the authenticated Supabase integration with explicit project ref `jlvhwsnhyisbdengnlnj`. Before a developer uses CLI commands, run `supabase --help`, `supabase link --help`, `supabase migration --help` and `supabase db push --help` for that installed version. Link only the explicit Kinora project ref; never run `db reset` remotely. Check `migration list` and local filename version first.

## Verification / rollback
Check `/`, metadata/robots, auth routes and protected data access; confirm no raw video requests, test permission denied and camera cleanup. Keep prior Vercel deployment available; rollback to previous successful build if release regression. DB rollback is migration-specific and should use a forward corrective migration for data changes. Common issues: missing env values (expected until Supabase), camera blocked on non-HTTPS, redirect URL mismatch, oversized JSONB motion sequence, RLS policy recursion/overbreadth, SSR import of browser APIs. Do not claim deployment until verified.
