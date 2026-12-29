# EDMO 360 — Campaign Planner

A complete React/TypeScript and FastAPI application for fictional Connected University's Marketing team. It includes persistent campaigns, server-side authorization, offline asset generation, compliance, launch gating and audit history.

## Stack

React 19, strict TypeScript, Vite, Tailwind v4, shadcn/ui, Lucide, TanStack Query, React Hook Form + Zod, Recharts. This Lovable workspace requires TanStack Start and file-based TanStack Router; React Router is deliberately not installed. Browser-only workspace rendering avoids cross-request demo state leakage.

## Setup in five commands or fewer

```sh
python -m pip install -r backend/requirements.txt
cd backend && python -m uvicorn app.main:app --reload
cd .. && npm install
npm run dev
npm test
```

The Lovable preview runs on port 8080. Standard local Vite port follows your configuration. Exact types and endpoints: [docs/API_CONTRACT.md](docs/API_CONTRACT.md).

## Environment and demo mode

- `VITE_API_BASE_URL`: default `http://localhost:8000/api/v1`.
- `VITE_USE_MOCK_API=true`: isolated fictional demo adapter. Demo state persists in this browser under `edmo360-demo-v1`. First visit starts a clearly labeled Marketing demo session for convenient preview. Use profile → Log out to exercise both demo logins. Remove that browser storage entry to reset demo data.
- `VITE_USE_MOCK_API=false`: real API only. Development defaults to demo mode if unset; production defaults to real mode if unset. No silent fallback on errors. You may deliberately publish a demo with explicit `true`, but it is NOT a production-connected backend.
- `.env.example` explicitly sets false. No keys or credentials are required by the frontend other than the user's session.
- This assignment project ships `.env` with `VITE_USE_MOCK_API=true` explicitly, so compiled previews also open the labeled fictional demo without requesting an unavailable localhost backend. This is a deliberate demo configuration, not an error-triggered fallback. When connecting FastAPI, override it with `VITE_USE_MOCK_API=false` in `.env.local` or the deployment environment and rebuild.

Demo-only credentials: Marketing `marketing@example.edu` / `MarketingDemo123!`; Admissions `admissions@example.edu` / `AdmissionsDemo123!`. Admissions cannot access the campaign workspace. Browser demo roles are not secure and are never used in real API mode.

## Included screens / routes

- `/`: overview, calculated campaign metrics, status chart, recent activity, recent campaigns.
- `/campaigns`: searchable/status-filtered campaign table; filters in URL.
- `/campaigns/new`: validated event brief and save draft.
- `/campaigns/$id`: resumable state-gated five-step wizard: brief, strategy, assets, approvals, launch.
- `/creative-studio`: all generated asset sets, separate ad/landing-page/form editors, desktop/mobile previews.
- `/approvals`: compliance summaries, approval progress, explicit asset approvals.
- `/launch`: backend readiness checks, disabled launch until ready, explicit simulation confirmation, confirmed timestamp and asset references.
- `/audit`: campaign/action/date/search filters, audit records, campaign links.
- `/assistant`: optional backend brief parsing, missing fields, explicit draft creation. No fake demo AI.
- `/login`: professional sign-in, two demo autofill buttons.
- `/access-denied`: Admissions role restriction.
- Root not-found and retryable error handling; shared loading state, toasts, duplicate-submit disabled controls, mobile drawer/collapsible desktop sidebar.

Shared components: AppShell, PageHeading, StatusBadge, CampaignTable, Stepper, BriefForm, Strategy/ChannelIcon, AssetCard/AssetEditor, ComplianceReview, LaunchDetails, SelectControl, ConfirmDialog, EmptyState, WorkspaceLoading. Modules live in `src/features`, API in `src/services`, isolated mocks in `src/mocks`, rules/types in `src/features/rules.ts` and `src/types`.

## Connect FastAPI

1. Implement every mandatory endpoint and matching expanded responses in the API contract, including cookie sessions, server-side Marketing checks, compliance, transactional audit writes, and launch readiness. No Supabase/Firebase/Lovable Cloud is used.
2. Configure CORS for the exact local/preview/published frontend origin with credentials, and appropriate secure cookies/CSRF handling. Verify your cookie configuration on the published domain.
3. Set `VITE_API_BASE_URL` to your HTTPS FastAPI service address including `/api/v1` and `VITE_USE_MOCK_API=false`. A published browser's localhost is that visitor's own machine, not your development computer.
4. Restart your local development process after environment changes; rebuild/re-publish for production changes.
5. Test login/logout, Admissions 403, session expiry 401, create/save/reload, recommendations, explicit approvals, validation failures, edit/regeneration approval reset, readiness, simulated launch, audit. Confirm no demo records or fabricated analytics appear in real mode.

No real advertising integrations, spend, student-data collection, or AI generation are performed by the frontend. Content, assumptions, and demo activity are fictional. The backend must supply real production generation. The mock compliance rules are illustrative, not complete production policy enforcement.

## GitHub

Source is tracked in this project's Git repository. Connect your own GitHub account/repository through Lovable’s More → Developer → Git → GitHub menu (or + → Project → GitHub in the chat input). Account linking cannot be performed by committing source. No GitHub connection or external backend integration has been verified.

## Checks

Rule/API tests cover brief validation, floor-based selected-budget calculations, overflow, Google limits, prohibited guarantees, unchecked consent, Marketing-only access, approval rendering/reset, saved drafts, launch gating, duplicate launch, and HTTP/network error handling. See `src/test`. Browser verification and production-build results are recorded in `docs/VERIFICATION.md` after execution.
