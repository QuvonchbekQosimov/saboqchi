@echo off
setlocal
cd /d "%~dp0" || exit /b 1
set "SABOQCHI_DIST_DIR=.next-final"
set "HACKATHON_PORT=3080"
if not exist ".saboqchi" mkdir ".saboqchi"
if not exist "frontend\.next-final\BUILD_ID" call npm run build
if not exist "frontend\.next-final\BUILD_ID" exit /b 1
powershell -NoProfile -Command "$ErrorActionPreference='Stop'; $url='http://127.0.0.1:3080'; try{$ready=(Invoke-RestMethod ($url+'/api/health') -TimeoutSec 2).status -eq 'ok'}catch{$ready=$false}; if(!$ready){$route=Get-NetIPConfiguration | Where-Object {$_.IPv4DefaultGateway -and $_.NetAdapter.Status -eq 'Up'} | Select-Object -First 1; if($route){$env:SABOQCHI_LAN_ADDRESS=($route.IPv4Address | Select-Object -First 1).IPAddress}; Start-Process (Get-Command node).Source -ArgumentList 'scripts/hackathon.mjs' -WorkingDirectory (Get-Location).Path -WindowStyle Hidden -RedirectStandardOutput '.saboqchi/final.log' -RedirectStandardError '.saboqchi/final-error.log'; for($i=0;$i -lt 30;$i++){try{if((Invoke-RestMethod ($url+'/api/health') -TimeoutSec 1).status -eq 'ok'){$ready=$true;break}}catch{};Start-Sleep -Milliseconds 500}};if(!$ready){throw 'Server ishga tushmadi. .saboqchi/final-error.log faylini tekshiring.'};if(!$env:SABOQCHI_NO_BROWSER){Start-Process $url}"
if errorlevel 1 pause

