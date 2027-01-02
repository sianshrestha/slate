#!/bin/sh
# Start of the container: bring the database up to date, create the demo project once, run Slate.
set -e

# Signs the login cookies. Without a fixed value, everyone has to log in again after a restart.
if [ -z "$SESSION_SECRET" ]; then
  SESSION_SECRET=$(node -p "require('node:crypto').randomBytes(32).toString('hex')")
  export SESSION_SECRET
fi

node server/dist/db/migrate.js
node server/dist/db/seed.js --if-missing
# `exec` lets the server receive the stop signal itself.
exec node server/dist/index.js
