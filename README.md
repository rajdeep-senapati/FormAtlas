# FormAtlas

Science-backed AI workout and budget-optimised nutrition platform built with Next.js, FastAPI, Supabase, and Google OR-Tools.

## Overview

- **Onboarding & Personalised Plans:** 3-step onboarding captures goals, experience, equipment, dietary preferences, daily `₹ INR` budget, and optional natural-language constraints (e.g., ankle/knee/wrist issues, lactose intolerance, food allergies).
- **Training (`/training`):** Deterministic workout split builder matching confirmed equipment and physical limitations, exercise guidance with muscle targets, YouTube form-search links, and printable PDF export.
- **Nutrition (`/nutrition`):** Google OR-Tools GLOP linear-programming meal optimiser targeting daily calorie/protein baselines within a `₹ INR` grocery budget, with substitutions and printable PDF export.
- **3D Anatomy (`/anatomy`):** Interactive gender-personalised 3D muscular anatomy explorer built with Three.js and `open-anatomy-3d`.
- **Progress Tracking (`/progress`):** Body measurements, BMI, workout/nutrition logs, and private progress photos with signed URLs. Guest preview mode is strictly read-only.
- **AI Fitness Coach (`/companion`):** Read-only Groq-powered chat assistant grounded in the authenticated user's saved plans and progress, with conversation history and topic/permission guardrails.
- **Admin Console (`/admin`):** Role-protected (`user_roles`) panel for overview metrics, user management (grant/revoke Pro, two-step account deletion), private photo review, body-fat estimation verification, and audit logs.

> Note: Calorie targets use a simplified, sex-neutral estimated baseline (not medical measurements). Food prices are estimated regional reference values in `₹ INR`.

## Tech Stack

- **Frontend:** Next.js 16 (App Router, Turbopack), React 19, TypeScript, Tailwind CSS 4, Three.js (`open-anatomy-3d`), `@supabase/ssr`
- **Backend:** FastAPI, Python 3.11+, Google OR-Tools (`GLOP`), Groq SDK, Supabase Python client, Pytest
- **Database & Auth:** Supabase Postgres (with Row Level Security), Supabase Auth, private Supabase Storage bucket (`progress-photos`)

## Local Setup

### 1. Frontend

```bash
npm install
npm run dev
```

Runs at `http://localhost:3000`.

### 2. Backend

```bash
cd backend
python -m venv .venv
# Windows PowerShell:
.\.venv\Scripts\Activate.ps1
# macOS / Linux:
# source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

Health check: `http://localhost:8000/health`

## Environment Variables

### Frontend (`.env.local` / Vercel)

| Variable | Required | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Yes | Supabase public anon/publishable key |
| `NEXT_PUBLIC_COMPANION_API_URL` | Yes (prod) | FastAPI base URL (defaults to `http://localhost:8000` in dev) |
| `NEXT_PUBLIC_SITE_URL` | Optional | Canonical site URL for `robots.txt` / `sitemap.xml` |

Never expose service-role keys, JWT secrets, or Groq API keys in `NEXT_PUBLIC_*` variables.

### Backend (`backend/.env` / Render / Railway / Fly)

| Variable | Required | Purpose |
| --- | --- | --- |
| `APP_ENV` | Optional | Environment name (default: `development`) |
| `CORS_ORIGINS` | Yes (prod) | Comma-separated allowed frontend origins (e.g., `https://your-app.vercel.app`) |
| `SUPABASE_URL` | Yes | Supabase project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes | Backend-only Supabase service-role key |
| `SUPABASE_JWT_SECRET` | Yes | JWT secret used for token verification fallback |
| `GROQ_API_KEY` | Yes (AI Coach) | Backend-only Groq API key |
| `GROQ_MODEL` | Optional | Default: `llama-3.1-8b-instant` |
| `GROQ_MAX_TOKENS` | Optional | Default: `350` |
| `GROQ_TIMEOUT_SECONDS` | Optional | Default: `20.0` |
| `COMPANION_DAILY_QUOTA` | Optional | Default: `30` |
| `COMPANION_RATE_LIMIT_PER_MINUTE` | Optional | Default: `8` |

## Supabase Setup & Migrations

Run the SQL migrations in order in the Supabase SQL Editor (or via Supabase CLI):

1. `supabase/migrations/20261218_companion_conversations.sql`
2. `supabase/migrations/20261219_core_platform_schema.sql`
3. `supabase/migrations/20261219_grant_schema_permissions.sql`

Create a **private** Storage bucket named `progress-photos` scoped per user folder (`auth.uid()`).

## Testing & Verification

```bash
# Frontend
npx tsc --noEmit
npm run lint
npm run build

# Backend (run from backend/)
.\.venv\Scripts\python.exe -m pytest tests -v
```

## Deployment

- **Frontend:** Deploy the repository root to Vercel and configure all `NEXT_PUBLIC_*` environment variables.
- **Backend:** Deploy `backend/` to a Python host (Render, Railway, Fly.io, etc.), configure backend secrets, and set `CORS_ORIGINS` to your deployed frontend origin.
- **Billing Note:** Pro upgrade requests currently direct users to email `formatlas@zohomail.com` for manual beta activation. No automated payment gateway is wired yet.
