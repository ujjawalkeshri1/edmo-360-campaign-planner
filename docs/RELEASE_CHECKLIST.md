# EDMO 360 Release Checklist

## Baseline

- [x] Assignment PDF and HR/job PDFs located locally for verification.
- [x] Assignment folders excluded from Git.
- [x] Backend baseline suite established.
- [x] Frontend baseline suite established.
- [x] Canonical root Python virtual environment verified.

## Local environment

- [x] Python 3.12 root virtual environment available.
- [x] FastAPI, Uvicorn and Alembic dependencies installed.
- [ ] Final Windows startup script executed in the final environment.
- [x] Browser end-to-end Playwright verification executed against real frontend and backend.
- [x] Dependency audits executed; npm and Python reports are clean.

## Product and security

- [x] Workspace registration implemented.
- [x] Workspace onboarding implemented.
- [x] Workspace settings implemented.
- [x] Workspace-scoped campaign queries implemented.
- [x] Workspace-scoped audit queries implemented.
- [x] Cross-workspace direct campaign access returned 404 in browser verification.
- [x] Admissions UI and API restrictions verified.
- [x] Original compliance and approval workflow retained.

## Release gate

- [ ] Final full test suite rerun after documentation.
- [x] 39 backend tests pass.
- [x] 33 frontend tests pass.
- [x] Final lint/build rerun after route and dependency changes.
- [ ] GitHub push verified.
- [ ] Public deployment status pending hosting credentials.
