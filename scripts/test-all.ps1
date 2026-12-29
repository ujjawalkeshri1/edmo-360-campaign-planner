$ErrorActionPreference = "Stop"
Set-Location (Split-Path -Parent $PSScriptRoot)
& ".\.venv\Scripts\python.exe" -m pytest backend/tests -q
cmd /d /c "npm.cmd test"
cmd /d /c "npm.cmd exec tsc -- --noEmit"
cmd /d /c "npm.cmd run lint"
cmd /d /c "npm.cmd run build"
