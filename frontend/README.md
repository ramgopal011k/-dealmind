# DealMind — frontend

React 19 + Vite 8 + Tailwind CSS v4 + React Router 7 + lucide-react. JavaScript (JSX), no UI kit.

## Scripts

```bash
npm install
npm run dev       # http://localhost:5173
npm run build     # production bundle in dist/
npm run preview   # serve dist/
npm run lint      # oxlint
```

## Environment

Copy `.env.example` to `.env`:

```bash
VITE_API_BASE_URL=http://localhost:8000
```

If the API does not answer `GET /api/health` at startup the app enters **Demo mode**: a banner and
"SAMPLE DATA" chips mark fictional data from `src/services/demo.js`, persisted in `localStorage`
under `dealmind.demo.v3`. No mock data is ever shown as if it were live.

## Structure

```
src/
  services/api.js        all endpoints, normalisers (camelCase + snake_case), connection state, demo fallback
  services/demo.js       seed deals (Acme Technologies etc.) + local briefing/answer engine + demo store
  lib/format.js          INR formatting (en-IN), dates, relative time, tone helpers
  lib/useAsync.js        loading/success/error/reload helper (ignores stale responses)
  lib/useConnection.js   subscribes to live/demo/connecting state
  components/
    Shell.jsx            sidebar, topbar, global deal search (⌘K / Ctrl K / "/"), notifications, user menu, demo banner
    primitives.jsx       Badge, Avatar, Modal, Toasts, SectionCard, EmptyState, ErrorState, Skeletons, Spinner, Field
    Briefing.jsx         AI meeting briefing panel (idle / staged loading / success with citations / error)
    Timeline.jsx         interaction timeline + add-interaction composer + memory sync status + highlight-on-cite
    AskPanel.jsx         Ask DealMind chat with evidence chips, confidence, retry, suggested questions
    Cite.jsx             citation chip that jumps to an interaction
  pages/
    Dashboard.jsx  Deals.jsx  DealDetail.jsx  Intelligence.jsx  Settings.jsx  NotFound.jsx
```

## Behaviour notes

- **API layer**: components never build URLs. Every response is normalised in `api.js`, so the backend
  can use camelCase or snake_case (see `../docs/API_CONTRACT.md`).
- **Mode switching**: pages depend on the connection mode in `useAsync`, so reconnecting re-fetches live data.
- **Error handling**: every API-backed section has loading, empty, error + retry states. Network failures
  on a live request switch to demo mode and surface the banner.
- **Evidence**: briefing references and chat evidence are `CiteChip`s; clicking scrolls to and highlights
  the matching timeline item (when the backend returns matching `interactionId`s).
- **Routing**: `/`, `/deals`, `/deals?new=1`, `/deals/:id`, `/intelligence`, `/settings`, `*` → NotFound.
  `?search=` on `/deals` stays in sync with the search box.
- **Design tokens**: `src/index.css` (`@theme` colours + `.card`, `.btn*`, `.field`, `.chip`, `.eyebrow`, `.num`, animations).
  Fonts: Inter Variable + JetBrains Mono Variable (bundled via `@fontsource-variable`, no network fonts).

## Known gaps

See the root `README.md` → "Not implemented". In short: notifications, editing deals, resolving
objections, auth, pagination, attachments.
