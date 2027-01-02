# ADR-0036: What happens when Slate starts with Docker

- **Status:** Accepted
- **Date:** 2027-01-02

## Context

`docker compose up --build` should be all it takes to try Slate (ADR-0017): no file to edit, no
second command, no account to create. The production mode refuses to start without a secret that
signs the login cookies, and a secret must not be in the repository.

## Decision

- **The container prepares everything itself:** it applies the migrations, creates the demo project
  if the demo account does not exist, and then starts the server. Later starts keep all data.
- **Without `SESSION_SECRET`, each start creates a random one.**
- **The app is reachable from this computer only,** and the database not even from there. The demo
  password is public, and there is no HTTPS.
- **The login page offers the demo account** in the image and in development. Other builds do not
  contain the hint; `VITE_DEMO_LOGIN=true` adds it.
- **The build runs all tests, two files at a time.** Every database test starts its own PostgreSQL.
  With one worker per processor, 4 GB of memory were not enough.
- **CI starts the image as well** and logs in with the demo account.

## Alternatives considered

- **A secret in `docker-compose.yml`:** everybody could read it and sign their own cookies.
- **Stopping with a request to set the secret:** safer on a real server, but one more step for
  everyone who only wants to look.

## Consequences

- After a restart of the container, everyone has to log in again unless `SESSION_SECRET` is set.
- The day of the demo project gets old while the database is kept. The seed command gives it a new
  date.
- Running Slate on a real server needs a proxy with HTTPS, a fixed secret and no demo account.
