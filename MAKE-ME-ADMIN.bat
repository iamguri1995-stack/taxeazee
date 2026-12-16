@echo off
cd /d "%~dp0"
echo First register on http://localhost:3100/register with your email.
set /p EMAIL=Type the email you registered with: 
docker exec supabase_db_compliance-platform psql -U postgres -c "update public.profiles set role='super_admin' where email='%EMAIL%'"
echo If it says "UPDATE 1", log out and log in again - you will see the Admin panel.
pause
