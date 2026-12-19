# DealMind — frontend

React 19 + Vite 8 + Tailwind CSS v4 + React Router 7 + lucide-react. JavaScript (JSX), no UI kit.

## Scripts

```bash
npm ci
npm run dev       # http://localhost:5173
npm run build     # production bundle in dist/
npm run preview   # serve dist/
npm run lint      # oxlint
npm test          # node --test (pure format helpers + API normalisers)
```

## Environment

Copy `.env.example` to `.env`:

```bash
VITE_API_BASE_URL=http://localhost:8000
# optional — only when the backend sets API_KEY
VITE_API_KEY=
```

- With `VITE_API_BASE_URL` set, the app probes `GET /api/health` at startup and, if reachable,
  reads and writes live data.
- A production build **without** `VITE_API_BASE_URL` skips probing and opens the labelled
  **Interactive demo** directly. Demo data is fictional, seeded in `src/services/demo.js` and saved
  in `localStorage` under `dealmind.demo.v4`; reset it from the top bar or Settings.
- If a configured backend is unreachable, the app stays on labelled demo data and shows Retry.
  Failed live requests surface an error; they never silently flip the data source.

## Structure

```
src/
  services/api.js        all endpoints, normalisers (camelCase + snake_case), connection state, demo fallback
  services/demo.js       seeded workspace + local briefing/answer engine + demo store
  lib/format.js          INR formatting (en-IN), dates, relative time, status/weighted-pipeline helpers
  lib/useAsync.js        loading/success/error/reload helper (ignores stale responses)
  lib/useConnection.js   subscribes to live/demo/connecting state
  components/
    Shell.jsx            sidebar, topbar, global deal search (⌘K / Ctrl K / "/"), notifications, mobile nav, demo bar
    primitives.jsx       Badge, Avatar, Modal, Toasts, SectionCard, EmptyState, ErrorState, Skeletons, Spinner, Field
    Briefing.jsx         AI meeting briefing (auto-prepared in demo, numbered citations)
    Timeline.jsx         interaction timeline + composer + edit/delete + memory sync status + highlight-on-cite
    AskPanel.jsx         Ask DealMind chat with streaming demo answers, evidence chips, confidence, retry
    Cite.jsx             citation chip that jumps to an interaction
  pages/
    Dashboard.jsx  Deals.jsx  DealDetail.jsx  Intelligence.jsx  Settings.jsx  NotFound.jsx
```

## Behaviour notes

- **API layer**: components never build URLs. Every response is normalised in `api.js`, so the
  backend can use camelCase or snake_case (see `../docs/API_CONTRACT.md`). FastAPI 422 validation
  details are flattened into a readable message.
- **Mode ownership**: `connect()` decides live vs demo. `request()` reports timeouts, network
  errors and HTTP errors to the caller without changing mode.
- **Derived status**: a deal stores `recordedStatus` from the backend; `dealStatus()` derives the
  effective UI status, including `At Risk` when `riskLevel === 'High'` and the deal is open.
- **Evidence**: briefing citations and chat evidence are `CiteChip`s; clicking opens the Timeline
  tab, scrolls to and highlights the matching interaction. Invalid backend citations are dropped
  server-side and evidence snippets are rendered as plain text.
- **Routing**: `/`, `/deals`, `/deals?new=1`, `/deals/:id`, `/intelligence`, `/settings`, `*` →
  NotFound. `?search=` on `/deals` stays in sync with the search box. `DealDetail` is keyed by deal
  id so tabs/briefing/chat reset between deals.
- **Responsive**: mobile bottom navigation, sticky Ask panel on desktop, `min-h-dvh` layout.
- **Design tokens**: `src/index.css` (`@theme` colours + `.card`, `.btn*`, `.field`, `.chip`,
  `.eyebrow`, `.num`, animations). Fonts: Inter Variable + JetBrains Mono Variable via
  `@fontsource-variable` (bundled, no network fonts).

## Deployment

`vercel.json` configures the Vite build and SPA rewrites for Vercel; `public/_redirects` covers
Netlify. Set `VITE_API_BASE_URL` (and optional `VITE_API_KEY`) as build-time environment variables.

## Known gaps

Notifications, accounts/team management, attachments, pagination and a light theme are not
implemented. Demo mode uses a deterministic local engine, not an LLM.
