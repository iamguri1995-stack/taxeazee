@echo off
title TaxEazee - local test
cd /d "%~dp0"
where node >nul 2>nul || (echo Node.js is not installed. Install the LTS version from https://nodejs.org and run this again. & pause & exit /b 1)
docker info >nul 2>nul || (echo Docker Desktop is not running. Open Docker Desktop, wait until it says "running", then run this again. & pause & exit /b 1)
if not exist .env.local copy local-testing\env.local-testing .env.local >nul
if not exist node_modules (
  echo Installing website files - first time only, takes a few minutes...
  call npm install || (pause & exit /b 1)
)
echo Starting the database - the first time this downloads about 2-3 GB...
call npx supabase start || (echo Database did not start. See the message above. & pause & exit /b 1)
echo.
echo ==============================================================
echo  Website:      http://localhost:3100
echo  Test emails:  http://localhost:54324
echo  Keep this window open. Press Ctrl+C to stop the website.
echo ==============================================================
start "" http://localhost:3100
call npm run dev -- -p 3100
