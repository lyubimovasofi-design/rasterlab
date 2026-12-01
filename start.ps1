# Запуск RasterLab одной командой: установка зависимостей, БД, сборка и старт сервера.
# Использование: powershell -ExecutionPolicy Bypass -File start.ps1 [-Public]
#   -Public  — дополнительно открыть публичную ссылку через Cloudflare Tunnel
param([switch]$Public)
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot

if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
  Write-Host 'Не найден Node.js. Установите Node.js 22.13+ с https://nodejs.org и запустите снова.' -ForegroundColor Red
  exit 1
}

if (-not (Test-Path 'server/node_modules') -or -not (Test-Path 'client/node_modules')) {
  Write-Host '> Установка зависимостей...' -ForegroundColor Cyan
  npm run install:all
}
if (-not (Test-Path 'server/data/rasterlab.db')) {
  Write-Host '> Создание базы данных с тестовыми данными...' -ForegroundColor Cyan
  npm run seed
}
if (-not (Test-Path 'client/dist/index.html')) {
  Write-Host '> Сборка клиента...' -ForegroundColor Cyan
  npm run build
}

# Секрет для подписи JWT генерируется один раз и хранится в server/.env (не попадает в git)
if (-not (Test-Path 'server/.env')) {
  $bytes = New-Object byte[] 32
  [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
  "NODE_ENV=production`nPORT=3000`nJWT_SECRET=$([Convert]::ToBase64String($bytes))" | Out-File -Encoding ascii 'server/.env'
}

if ($Public) {
  $cf = Join-Path $env:LOCALAPPDATA 'cloudflared\cloudflared.exe'
  if (-not (Test-Path $cf)) {
    Write-Host '> Загрузка cloudflared...' -ForegroundColor Cyan
    New-Item -ItemType Directory -Force (Split-Path $cf) | Out-Null
    [Net.ServicePointManager]::SecurityProtocol = 'Tls12'
    Invoke-WebRequest 'https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-windows-amd64.exe' -OutFile $cf -UseBasicParsing
  }
  $log = Join-Path $env:TEMP 'rasterlab-tunnel.log'
  Start-Process $cf -ArgumentList "tunnel --no-autoupdate --url http://localhost:3000 --logfile `"$log`"" -WindowStyle Hidden
  Write-Host '> Публичная ссылка появится через несколько секунд в файле:' $log -ForegroundColor Cyan
}

Write-Host '> Сервер: http://localhost:3000  (остановка — Ctrl+C)' -ForegroundColor Green
Start-Process 'http://localhost:3000'
node server/src/server.js
