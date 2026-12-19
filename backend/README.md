# DealMind backend

FastAPI + SQLAlchemy API for DealMind. Run from `backend/` with Python 3.12:

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
Copy-Item .env.example .env
.\.venv\Scripts\python.exe -m pytest -q
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Interactive API docs: `http://localhost:8000/docs`.

## Environment

See `.env.example`. Highlights:

| Variable | Purpose |
| --- | --- |
| `SUPABASE_URL` | Supabase project URL. Required to verify access tokens for API routes. |
| `SUPABASE_ANON_KEY` | Supabase anon/public key sent as `apikey` during token verification. Never use a service-role key. |
| `GROQ_API_KEY` | Required for AI briefing and Q&A on deals with interactions. |
| `GROQ_MODEL` | Default `openai/gpt-oss-20b` (must support strict structured outputs). |
| `GROQ_TIMEOUT_SECONDS` | Per-request Groq timeout (default `30`). |
| `GROQ_MAX_RETRIES` | Retry count for transient Groq failures (default `2`). |
| `SUPABASE_DB_URL` | Optional PostgreSQL connection string; otherwise SQLite. |
| `SQLITE_PATH` | Default `dealmind.sqlite3` relative to the working directory. |
| `HINDSIGHT_API_KEY` / `HINDSIGHT_API_URL` | Optional Hindsight memory indexing/recall. |
| `API_KEY` | Optional shared secret. When set, every `/api` route except `/api/health` requires `X-API-Key`. |
| `RATE_LIMIT_PER_MINUTE` | Per-client sliding one-minute limit (default `240`, `0` disables). Returns `429` + `Retry-After`. |
| `CORS_ORIGINS` | Comma-separated allowed origins. Allows `GET, POST, PATCH, DELETE, OPTIONS` and `Content-Type, Accept, X-API-Key, Authorization, apikey`. |

Every `/api` route except `/api/health` requires a Supabase access token in
`Authorization: Bearer <access-token>`. The API validates it with Supabase Auth and uses the
returned user UUID to isolate deals and tasks; legacy rows without an owner remain inaccessible.
Configure the frontend `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` for the same Supabase project.
If Supabase Auth configuration is missing or unavailable, protected requests fail closed with
`503`. The optional `API_KEY` remains an additional shared-secret check, not a replacement for
Supabase authentication.

## Behaviour notes

- Stored deal status is never overwritten by derived risk. `DealSummary` returns `recorded_status`,
  `risk_level` (`Low`/`Medium`/`High`), `open_concerns`, `open_objections`, counts and last activity.
- Editing/deleting deals and interactions is supported. Interaction edits re-sync to memory; a
  resolution note (`resolved`, `approved`, `unblocked`, `cleared`) clears prior open concerns and
  objections on the deal.
- `POST /api/deals/import` accepts up to 500 validated deals and inserts the batch atomically for
  the authenticated owner.
- `/api/intelligence` returns portfolio deals, concerns, objections and recent interactions.
- LLM output citations are verified against stored records; invalid citations are dropped and
  only verified evidence is returned to the frontend.
- SQLite is fine for local demos; use Supabase Postgres for durable shared deployments.

## Vercel Functions

Create a separate Vercel project with the repository's `backend/` directory as its **Root
Directory**. Vercel detects the FastAPI app in `app/main.py` and installs `requirements.txt`.
Configure these runtime variables in every Vercel environment used:

- `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_DB_URL` from the same Supabase project.
- `CORS_ORIGINS` set to the frontend's exact HTTPS origin.
- `GROQ_API_KEY` to enable live AI briefing and Q&A.

The API fails startup on Vercel if Supabase Auth or the durable Postgres URL is missing; it will
not silently use ephemeral SQLite storage. Verify the deployment at `/api/health`. Keep the
Supabase service-role key out of the frontend and do not commit runtime values.

## Docker

```bash
docker build -t dealmind-api ./backend
docker run -p 8000:8000 \
  -e SUPABASE_URL=... \
  -e SUPABASE_ANON_KEY=... \
  -e GROQ_API_KEY=... \
  -e SUPABASE_DB_URL=... \
  -e API_KEY=... \
  dealmind-api
```

The image runs Uvicorn on `0.0.0.0:8000`. SQLite data lives inside the container at
`/app/dealmind.sqlite3`; mount a volume or configure `SUPABASE_DB_URL`. Set `CORS_ORIGINS` to the
deployed frontend origin. Set `API_KEY` only when using an additional shared-secret check.

[Frontend](../frontend/README.md) · [API contract](../docs/API_CONTRACT.md)
