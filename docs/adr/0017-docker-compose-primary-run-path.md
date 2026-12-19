# ADR-0017: Docker Compose as the primary run path; local PostgreSQL as the alternative

- **Status:** Accepted
- **Date:** 2026-11-19

## Context

Graders need to start the app with as little setup as possible. A tutor in an earlier course
preferred Docker.

## Decision

`docker compose up --build` is the primary way to run Slate. A local Node.js + PostgreSQL setup is
documented as the alternative. The multi-stage Dockerfile runs the test suite in its build stage,
and the runtime image runs as the non-root `node` user.

## Consequences

- One command starts the database and the app.
- Failing tests block the image from building.
