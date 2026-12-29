$ErrorActionPreference = "Stop"
Set-Location (Split-Path -Parent $PSScriptRoot)

if (-not (Test-Path ".venv")) {
    py -3.12 -m venv .venv
    if ($LASTEXITCODE -ne 0) { py -3.11 -m venv .venv }
}

& ".\.venv\Scripts\python.exe" -m pip install --upgrade pip
& ".\.venv\Scripts\python.exe" -m pip install -r backend/requirements.txt
cmd /d /c "npm.cmd install"

Copy-Item .env.example .env.local -ErrorAction SilentlyContinue
Write-Host "Setup complete. Use scripts/start-dev.ps1."
