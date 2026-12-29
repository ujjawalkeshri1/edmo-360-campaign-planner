# Verification — December 29, 2026

## Executed
- `bun run test -- --maxWorkers=2`: 3 test files, 29 tests passed, including compiled-demo configuration and unconfigured-production safeguards.
- `bun run build`: production client and server build passed.
- Automatic workspace TypeScript checks: build OK after app changes.
- Chromium / Python Playwright: desktop 1280×1800 and phone 390×844, using the running application at localhost:8080.

## Browser checks completed
1. Overview metrics, status chart, campaign table, live controls.
2. Empty-brief validation; example brief; saved draft persists after reload.
3. Budget overflow blocks approval; explicit confirmation approves the plan; creative generation follows approval.
4. Google 31-character headline counter; failed approval from the adapter; corrected headline clears compliance violation.
5. Registration email consent is unchecked by default; removing consent displays a blocking violation; landing page desktop/mobile preview.
6. Explicit approval of all eight required assets; readiness enables launch; launch confirmation receives simulated success and timestamp.
7. Audit contains the confirmed launch record; all navigation destinations open.
8. Logout; Admissions login shows access denied; Marketing login returns to overview.
9. Mobile drawer opens and closes with navigation.
10. Collapsed navigation remains named and can expand; help and notifications dialogs; campaign search/status filtering persists after refresh.
11. Launch is disabled for the pending campaign; audit action filtering.
12. Mobile sidebar hidden offscreen and document has no horizontal overflow; tables retain their own horizontal scrolling.

## Not verified / limitations
- No external FastAPI service was supplied; live authentication, production cookies/CORS, generation, and server-side enforcement are untested.
- All demo campaign content, costs, user details, and activity are fictional. Demo persistence is browser-only; real mode persists through FastAPI.
- Production defaults to real mode unless VITE_USE_MOCK_API=true is explicitly configured. There is no fallback to mock data.
- Assistant parsing is only wired to the optional FastAPI endpoint; demo mode explicitly reports it unavailable.
- No ads are actually published; launches are simulated. Registration forms are previews and do not collect student data.
- GitHub account/repository linking requires an eligible owner/admin in Lovable's GitHub menu and has not been performed.
- Workspace requires TanStack Router rather than the requested React Router; equivalent file-based navigation and protected rendering are implemented.

## Compiled-preview connection fix
- The reported compiled preview requested `http://localhost:8000/api/v1/auth/me`; no FastAPI backend was available. Development-only demo defaults do not apply to compiled previews.
- Added explicit project `.env` configuration `VITE_USE_MOCK_API=true`; no runtime fallback or live-mode behavior was changed. `.env.example` remains the real-backend setup example.
- Browser checks passed against both localhost:8080 development and the compiled Cloudflare Worker served with `wrangler dev --config dist/server/wrangler.json --port 4173`: overview, campaign navigation, reload, visible fictional-demo labeling, zero localhost:8000 requests, and no page runtime errors.
- Plain `vite preview` was unsuitable for this Nitro output because it looked for a nonexistent `dist/server/server.js`; the generated Worker configuration was used for compiled verification instead.
