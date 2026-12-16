#!/usr/bin/env bash
read -rp "Email you registered with: " EMAIL
docker exec supabase_db_compliance-platform psql -U postgres -c "update public.profiles set role='super_admin' where email='${EMAIL//\'/}'"
