#!/usr/bin/env bash
# Mac / Linux version of START-WEBSITE.bat
set -e
cd "$(dirname "$0")"
command -v node >/dev/null || { echo "Install Node.js LTS from https://nodejs.org"; exit 1; }
docker info >/dev/null 2>&1 || { echo "Start Docker Desktop first"; exit 1; }
[ -f .env.local ] || cp local-testing/env.local-testing .env.local
[ -d node_modules ] || npm install
npx supabase start
echo "Website: http://localhost:3100   Test emails: http://localhost:54324"
npm run dev -- -p 3100
