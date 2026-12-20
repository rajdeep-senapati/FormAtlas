# FormAtlas AI Fitness Companion — Backend & Full-Stack Setup

## 1. Backend Installation (Python 3.12+ / FastAPI)

```bash
cd backend
python -m venv .venv
# Windows:
.venv\Scripts\activate
# macOS/Linux:
# source .venv/bin/activate

pip install -r requirements.txt
cp .env.example .env
```

Fill in `backend/.env`:
- `SUPABASE_URL`: Your Supabase project URL
- `SUPABASE_SERVICE_ROLE_KEY`: Your Supabase service role key (server-side only)
- `SUPABASE_JWT_SECRET`: Your Supabase JWT secret (Project Settings -> API -> JWT Secret)
- `GROQ_API_KEY`: Your Groq API key (server-side only)
- `GROQ_MODEL`: e.g. `llama-3.1-8b-instant`

## 2. Supabase Migration

Run the SQL migration in `supabase/migrations/20261218_companion_conversations.sql` via the Supabase SQL Editor or `supabase db push`. This creates:
- `public.conversations`
- `public.messages`
- Row Level Security (RLS) policies ensuring users can only access their own records.

## 3. Running Locally (Backend + Frontend)

Terminal 1 (FastAPI backend):
```bash
cd backend
uvicorn app.main:app --reload --port 8000
```

Terminal 2 (Next.js frontend):
```bash
cp .env.example .env.local
npm run dev
```

## 4. API Endpoints

- `GET /health` — Backend, Groq, and Supabase configuration status.
- `GET /api/v1/companion/conversations` — List authenticated user's conversations.
- `POST /api/v1/companion/conversations` — Create a new conversation.
- `GET /api/v1/companion/conversations/{conversation_id}/messages` — Retrieve messages (ownership-verified).
- `POST /api/v1/companion/chat` — Send a message, enforce read-only permissions & quotas, retrieve user context, call Groq, and persist messages.

## 5. Running Backend Tests

```bash
cd backend
pytest
```
