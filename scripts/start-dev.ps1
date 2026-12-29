$ErrorActionPreference = "Stop"
Set-Location (Split-Path -Parent $PSScriptRoot)
$env:DATABASE_URL = "sqlite:///$((Join-Path (Get-Location).Path 'edmo360.db'))"
$env:JWT_SECRET = "local-development-secret-change-before-production-32chars"
$env:CORS_ORIGINS = "http://localhost:8080,http://localhost:5173"

Push-Location backend
try {
    & "..\.venv\Scripts\python.exe" -m alembic upgrade head
    if ($LASTEXITCODE -ne 0) { throw "Database migration failed." }
} finally {
    Pop-Location
}
Start-Process -FilePath ".\.venv\Scripts\python.exe" -ArgumentList "-m","uvicorn","backend.app.main:app","--host","127.0.0.1","--port","8000","--reload","--reload-exclude","*/.venv/*","--reload-exclude","*/node_modules/*" -WorkingDirectory (Get-Location)
Start-Process -FilePath "cmd.exe" -ArgumentList "/d","/c","npm.cmd run dev -- --host localhost --port 8080" -WorkingDirectory (Get-Location)
