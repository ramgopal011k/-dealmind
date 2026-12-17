# DealMind backend

Run from the repository root on Windows with Python 3.12 and Node.js installed.

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
Copy-Item .env.example .env
.\.venv\Scripts\python.exe -m pytest -q
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Set `GROQ_API_KEY` in `backend/.env` before starting Uvicorn to enable briefing and Q&A for recorded interactions. The default model is `openai/gpt-oss-20b`. Model overrides must support strict structured outputs. [Groq quickstart](https://console.groq.com/docs/quickstart) · [Structured outputs](https://console.groq.com/docs/structured-outputs)

In a second terminal, run the existing frontend from a full checkout of the backend branch.

```powershell
cd frontend
npm ci
npm run dev
```

Open `http://localhost:5173` and confirm the UI shows a live connection. Create a deal, log a security concern, then log a second interaction giving the reason for a postponement. Generate a briefing, ask why the purchase was postponed, and click the evidence reference to jump to the recorded interaction. The API is also available at `http://localhost:8000/docs`.

## Storage and memory

The default demo database is `backend/dealmind.sqlite3`. It persists across restarts on the same disk. To use Supabase PostgreSQL, set `SUPABASE_DB_URL` in `backend/.env` to the session pooler connection string from the Supabase Connect dialog. Include `sslmode=require` and use a database role permitted to create the `dealmind` schema and tables. Each storage mode has its own data. [Supabase connection options](https://supabase.com/docs/guides/database/connecting-to-postgres)

Set `HINDSIGHT_API_KEY` in `backend/.env` and restart the API to enable Hindsight. `HINDSIGHT_API_URL` defaults to `https://api.hindsight.ai`. Each deal gets its own memory bank when a new note is indexed. The original note is saved first, so a failed Hindsight request still leaves the note available for briefing and Q&A. Existing notes stay available in the database. [Hindsight Python SDK](https://docs.hindsight.ai/cloud/python-sdk/)

With Hindsight enabled, the API sends new interaction text and timestamps to Hindsight and can recall relevant original note IDs for a briefing or question. DealMind checks those IDs against the requested deal's database records and uses those records as evidence. Groq generates the briefing and answer, so it still needs its own key.

The API binds to localhost for the demo. The application has no sign-in or authorization layer. Keep it on a trusted local connection and use sample interactions for demonstrations. With Groq enabled, the API sends recent interaction content and deal metadata to Groq for processing.

[Frontend analysis](docs/FRONTEND_ANALYSIS.md) · [API contract](docs/API_CONTRACT.md)
