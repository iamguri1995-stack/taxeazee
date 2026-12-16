@echo off
cd /d "%~dp0"
call npx supabase stop
echo Database stopped. Your test data is kept for next time.
pause
