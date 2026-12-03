# Docker 없이 로컬에서 실행한다 (Windows PowerShell). 서버 12181, 화면 12171.
#   .\scripts\dev.ps1
$root = Split-Path -Parent $PSScriptRoot
Set-Location "$root\backend"
if (-not (Test-Path .venv)) { python -m venv .venv }
& .\.venv\Scripts\pip install -q -r requirements.txt
$back = Start-Process -PassThru -NoNewWindow -FilePath ".\.venv\Scripts\uvicorn.exe" `
    -ArgumentList "app.main:app","--host","0.0.0.0","--port","12181","--reload","--reload-dir","$root\backend","--reload-dir","$root\modules"
try {
    Set-Location "$root\frontend"
    if (-not (Test-Path node_modules)) { npm install }
    npm run dev
} finally { Stop-Process -Id $back.Id -ErrorAction SilentlyContinue }
