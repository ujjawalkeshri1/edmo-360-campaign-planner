# Final Verification Report

Verification date: 2026-12-29

## Verdict: not ready — critical requirements remain

An end-to-end synthetic campaign reached simulated launch in production, and the isolated PostgreSQL migration checks passed. A production event-time error discovered during that workflow was corrected, tested locally and verified in the live API and UI. However, the required prohibition on admission or outcome promises remains only partially verified: deterministic phrase matching cannot recognize every paraphrase. Render's deployment status, exact active commit and logs were not independently available.

## Requirement coverage

PASS applies only to the evidence stated. PARTIAL means an aspect remains unverified or limited; this table does not certify every possible input or interface control.

| Area | Status | Evidence |
| --- | --- | --- |
| Brief and saved campaign | PASS | Production synthetic campaign was created and persisted on reload. After the event-time correction, the API and Launch Center showed the original 17:00 America/New_York. |
| Channel planning | PASS | Production generated six strategies, allocated $1,500 to Google Search, displayed 50 estimated registrations and explicitly approved the plan. |
| Creative generation | PASS | Production generated an ad, landing page and form; local generation also succeeded without an API key. |
| Edits, regeneration and approvals | PASS | Production regeneration replaced an approved ad with a draft. Backend and isolated PostgreSQL tests cover edit and plan-change invalidation with foreign keys enforced. |
| Length and consent checks | PASS | Backend tests cover 30/31 and 90/91 boundaries, Unicode, missing and preselected consent; frontend tests cover matching boundaries. Production approval without consent returned 422. |
| Prohibited promises | PARTIAL | Tests cover representative admission and employment promises, including mixed disclaimers; production rejected a prohibited admission claim. Phrase matching cannot recognize every paraphrase. |
| Launch gating and simulation | PASS | Production rejected an unapproved launch with 422, required explicit confirmation, completed a simulated launch and rejected a different-key duplicate with 409. No real ads were launched. |
| Marketing and Admissions roles | PASS | Production Marketing login reached the dashboard; Admissions saw the restricted page, and direct campaign, audit and launch requests returned 403. |
| Audit records | PASS | Sixteen production synthetic-campaign records contained actor, timestamp and action. Tests retain asset references after plan changes. |
| Persistence | PARTIAL | Production launch persisted on reload; local SQLite persistence survived a backend restart. Production persistence after a backend restart was not independently verified. |
| Offline generation | PASS | A local real API generated assets with the template provider and no external API key. |
| Test coverage | PASS | 68 backend and 49 frontend tests passed locally, including authorization, compliance and launch gates. |
| Documentation | PARTIAL | README documents setup, architecture, data model, decisions, limitations, AI usage and future work. The complete setup scripts were not executed end to end. |
| Live deployment | PARTIAL | Public frontend, health and docs returned HTTP 200; the user reported migration `0003` deployed, and the event-time correction was observed live. Render's exact active commit and logs were not independently available. |
| Submission | NOT VERIFIED | No submission was sent; evaluator access has not been verified. |
| External LLM provider | NOT APPLICABLE | Optional adapter is not implemented. |
| Conversational workflow | PARTIAL | Optional parser exists; a complete conversational workflow was not verified. |

These are grouped categories, not a guarantee that every mandatory control or browser path was exercised.

## Issues reproduced and corrected

1. Claim checking previously allowed a denial elsewhere to suppress a separate prohibited claim. Matching is now per claim, including claims split across fields. It remains a limited phrase matcher requiring human review.
2. Plan changes caused foreign-key failures when deleting assets with audit references or recommendations before assets. Migration `20261229_0003` preserves historical asset identifiers; dependent deletion ordering and regression tests were corrected.
3. Landing-page and form launch references shared a snapshot key. New snapshots use asset IDs; historical snapshots were not rewritten and may be incomplete.
4. Client and server character counts differed for supplementary Unicode characters. Tested counters now use matching code-point counts.
5. Preselected consent was rejected but omitted from compliance failures; the response now reports it.
6. The Windows startup script invoked Alembic from the wrong directory; the corrected invocation reached head on an isolated SQLite database.
7. An example brief and backend fixture used a fixed near-term date; both now choose a future date.
8. PostgreSQL returned a timezone-aware event as UTC, and the API paired its UTC clock time with the campaign's local timezone. The correction converts aware timestamps to the campaign timezone while retaining SQLite's naive wall time. Winter, summer, date rollover and naive timestamps passed regression tests; the live API and Launch Center subsequently showed the original local time.
9. Approval accepted the claims "Admission is certain" and "Employment is certain". Local backend and frontend checks now reject these tested claims, and the live API returned 422 for approval of each.

## Automated verification

| Check | Result |
| --- | --- |
| Backend suite | 68 passed, 0 failed; 112 warnings. |
| Frontend suite | 49 passed in 4 files, 0 failed. |
| TypeScript | Passed. |
| Lint | 0 errors; 8 Fast Refresh warnings. |
| Production build | Passed. |
| npm audit | 0 vulnerabilities reported at the audit. |
| pip-audit of backend requirements | No known vulnerabilities reported at the audit. |
| Docker build/container imports | NOT TESTED: Docker unavailable. |
| SQLite migrations | Fresh upgrade through `20261229_0003`, upgrade with existing audit data, foreign-key checks and guarded downgrade tested on isolated databases. |
| PostgreSQL/Neon migrations | PASS on isolated test branch: verified the branch identity from PostgreSQL, upgraded `0002` to `0003` and repeated the upgrade, preserved synthetic audit references and original user/workspace data, and enforced the asset foreign key. Fresh initialization and API integration also passed in a separate disposable database. |

The test branch initially contained no campaign, asset or audit rows, so a synthetic historical asset and audit were inserted to test the backfill. The fresh database exercised registration, planning, approval and invalidation, compliance, consent, launch, duplicate prevention, audit preservation and workspace isolation; it was removed after success. An earlier failed-harness database remains on the test branch. The corrected test request passed; no production database was reset or truncated.

## Browser and API verification

### Local isolated database, real API

- Marketing login, six strategy options, planning, generation, three approvals and a confirmed simulated launch passed.
- Pre-approval launch returned 422; a different-key duplicate returned 409. Audit records contained actor, timestamp and action.
- Launch survived reload and backend restart. A separate workspace received 404 for another workspace's campaign, audit and asset.
- Every UI control was not individually exercised.

### Public deployment

- Frontend, backend `/health` and `/docs` returned HTTP 200. One earlier health request returned 502 before a subsequent 200; its cause was not verified.
- A synthetic workspace registered and completed campaign creation, strategy generation, budget allocation, plan approval, creative generation and simulated launch. Reload retained the launch and the dashboard showed one launched campaign.
- Prohibited admission text and missing consent each blocked approval with 422. Regeneration invalidated an approved ad. Unapproved launch returned 422, and a different-key duplicate returned 409.
- After the certainty-claim correction was pushed, a second synthetic workspace and draft campaign were created; approval of both "Admission is certain" and "Employment is certain" returned 422. The synthetic user was logged out and temporary session storage cleared.
- Sixteen audit records included actor, timestamp and action. A second synthetic workspace had no campaigns and received 404 for the first workspace's campaign and audit.
- Marketing demo login and logout, Admissions restriction and direct API 403s, synthetic logout, `/auth/me` 401, protected-route redirect and synthetic login again passed.
- The event created for 17:00 America/New_York was returned as 22:00 on the previously deployed backend. After the correction was pushed, the live API returned 17:00 and the Launch Center displayed 17:00 America/New_York.
- After that check, synthetic logout redirected to login, `/auth/me` returned 401 and the temporary browser session-storage credentials were removed.
- Incognito, blocked-third-party-cookie mode, every route and every possible browser-back/session-expiry case were not fully tested. Synthetic production accounts and a campaign were created for this authorized test; no real communications or paid services were triggered.

## Deployment and security

- GitHub `main` contains the verified migration and earlier corrections through `98af19f`; the user reported Render live at that commit and migration `0003` completed. Render deployment ID and logs were not independently accessible.
- Time-zone correction `db7696e` was pushed after its local tests; GitHub reported Vercel success, and the corrected behavior was observed in the live backend and frontend. This behavior does not independently identify the active Render commit.
- Compliance correction `7f94ae7` passed the full local suites; GitHub reported Vercel success and the live backend rejected both newly tested certainty claims. Render's exact active commit and logs were not independently available.
- The user confirmed the production revision was `20261229_0002` before deployment and that a recovery option was available. Its details were not independently inspected.
- The tracked-file/history check found no assignment PDFs; the local assignment directory remains ignored. A local scan of reachable blobs found no matches for selected common credential patterns; this is not a guarantee that every possible secret was detected.
- Public demo credentials are seeded in production. Do not use the installation for real private data without changing that policy and hardening the service.
- Logout removes the browser cookie but does not revoke a previously copied JWT before expiry. Cross-site cookies can be blocked by browser privacy settings; no verified same-origin proxy exists. Authentication throttling is process-local.
- The Vercel rewrite contains an unused placeholder; observed requests went directly to the backend. No paid resources were created during verification. Hosting settings and production environment variable values were not independently inspected.

## Required next actions

1. Confirm the latest Render deployment's commit, migration and startup logs; verify Vercel deployment and health after the final documentation push.
2. Resolve or explicitly accept the incomplete deterministic claim matching and use human review; it cannot guarantee detection of every prohibited paraphrase. Verify any required browser and persistence scenarios not tested above.
3. Verify evaluator access, then submit the GitHub repository and deployed prototype links as required by the assignment. The user must submit them; no submission was made automatically.
