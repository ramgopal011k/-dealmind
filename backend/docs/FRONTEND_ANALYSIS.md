# Frontend analysis

The local checkout started on an unborn `main`, and GitHub initially had no refs. During implementation GitHub published `frontend` as its default branch. It was the only remote branch at final inspection and pointed to `9a21768`. The `frontend/main-ui` ref was unavailable. This analysis uses the published [frontend source](https://github.com/ramgopal011k/dealmind-/tree/9a21768aa9c14d3905dc8e8f5ade517754aa22f3/frontend) and the frontend team's [proposed API contract](https://github.com/ramgopal011k/dealmind-/blob/9a21768aa9c14d3905dc8e8f5ade517754aa22f3/docs/API_CONTRACT.md).

The React and Vite app centralizes network calls and response normalization in [services/api.js](https://github.com/ramgopal011k/dealmind-/blob/9a21768aa9c14d3905dc8e8f5ade517754aa22f3/frontend/src/services/api.js). It defaults to `http://localhost:8000`, probes `/api/health` first, and serves on port 5173 by default. API requests have a 20-second timeout.

| View | Actions and API dependencies |
| --- | --- |
| Dashboard | Uses `GET /api/dashboard` for metrics, recent deals and interactions, stage breakdown, and at-risk cards. Links open deals and the New deal form. |
| Deals | Loads `GET /api/deals`. The create modal posts `company`, `value`, `stage`, and `status`. The list sorts and filters locally. The API adapter supports an optional `search` query. |
| Deal detail | Loads `GET /api/deals/{id}` with embedded interactions, concerns, and objections. It also consumes last interaction date and counts. Optional metadata such as owner and industry has frontend defaults. |
| Timeline | Log interaction posts `type`, a title derived from the text, and `content` to `/api/deals/{id}/interactions`. It then reloads deal detail. The API layer also exposes a GET for an interaction list. |
| Meeting briefing | Sends a bodyless POST and consumes findings, questions, recommendations, and `references`. Citation chips scroll to the corresponding timeline entry. |
| Ask DealMind | Sends `{"question":"…"}` to the ask route and renders `answer` and `evidence` with an interaction ID and excerpt. Conversation state stays in the browser. |
| Intelligence | Live mode fetches the deal list. The frontend initializes portfolio-wide concerns, objections, and interactions as empty arrays, so only the deal-backed sections use live data. |
| Settings, shell, and not-found view | Settings can repeat the health probe and reset browser demo data. Notifications, team management, deal editing, and objection resolution have no live API calls. |

[services/demo.js](https://github.com/ramgopal011k/dealmind-/blob/9a21768aa9c14d3905dc8e8f5ade517754aa22f3/frontend/src/services/demo.js) provides fictional sample deals, interactions, concerns, objections, briefings, and Q&A. Browser demo data uses the `dealmind.demo.v3` localStorage key. The live backend starts with its own database.

The frontend memory badge accepts `synced`, `pending`, and `failed`. Live responses return `memory_status: "synced"` after an original interaction is saved and available for retrieval. The separate `memory_sync_status: "not_configured"` reports external memory synchronization.
