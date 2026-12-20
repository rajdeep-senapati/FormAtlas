# FormAtlas Implementation Checklist

## Completed in Repository
- [x] Phase 1: Full repository audit and duplicate AI cleanup (`src/app/api/companion/route.ts` removed).
- [x] Phase 2: Complete versioned Supabase schema migration (`supabase/migrations/20261219_core_platform_schema.sql`) with profiles, RBAC `user_roles`, trusted `entitlements`, onboarding, plans, curated datasets, progress, private `progress_photos`, traces, AI usage logs, feature flags, audit logs, and RLS.
- [x] Phase 2: Branded FormAtlas Auth with `@supabase/supabase-js` + `@supabase/ssr`, `src/proxy.ts`, `/login`, `/signup`, `/forgot-password`, `/reset-password`, `/auth/callback`, `/account`, and `AccountMenu`.
- [x] Phase 2: Hardened FastAPI JWT verification (`RS256`/`ES256` via JWKS, `iss`/`aud`/`exp` validation, optional `HS256` legacy support).
- [x] Phase 3: Progressive Onboarding wizard (`/onboarding`) & API (`POST /api/v1/onboarding`) with equipment discovery.
- [x] Phase 3: Deterministic Workout Engine (`backend/app/services/workout_engine.py`) with selection/rejection traces.
- [x] Phase 3: Deterministic Nutrition Optimiser using **Google OR-Tools GLOP** (`backend/app/services/nutrition_engine.py`) with INR prices, dietary filtering, and optimisation traces.
- [x] Phase 4: Existing Dashboard, Anatomy (3D male/female), Training (simplified + PDF + modal companion), Nutrition (INR + `₹` + PDF + substitutions), Progress (private photos + empty states), and Companion (FastAPI + Groq + Supabase) preserved.
- [x] Phase 5: Trusted DB-backed `entitlement_service.py` (Free vs Pro regeneration gating), separate `user_roles` Admin RBAC, Audit & AI Usage logging, and separate private Admin Console (`/admin`).

## Requires External Configuration / Manual Steps
- [ ] Security fix: Remove `SUPABASE_SERVICE_ROLE_KEY` from `.env.local` (keep it only in `backend/.env`), and add `NEXT_PUBLIC_SUPABASE_URL` + `NEXT_PUBLIC_SUPABASE_ANON_KEY` to `.env.local`.
- [ ] Apply both SQL migrations in Supabase SQL Editor:
  - `supabase/migrations/20261218_companion_conversations.sql`
  - `supabase/migrations/20261219_core_platform_schema.sql`
- [ ] Create a **private** Supabase Storage bucket named `progress-photos` with user-folder RLS policies.
- [ ] Seed your initial admin account row in `public.user_roles` (`role = 'owner'` or `'admin'`).
- [ ] Configure Supabase Auth Redirect URLs (`http://localhost:3000/auth/callback`, `http://localhost:3000/reset-password`).
- [ ] Set up live frontend-to-backend hydration on `/training`, `/nutrition`, and `/progress` once the Supabase migrations are applied.
- [ ] Configure free-tier deployment (Vercel for Next.js, Render/Railway/Fly.io for FastAPI, Supabase for DB/Auth/Storage).
