# ADR-0016: Seeded demo project for graders

- **Status:** Accepted
- **Date:** 2026-11-19

## Context

A grader should see the core feature, the daylight check, within seconds of starting the app.

## Decision

`npm run db:seed` creates the demo user `demo@slate.test` and the project _Last Train to Deutz_ with
one deliberate daylight conflict. The demo credentials are documented in the README; they are local
test data only.

## Details settled during implementation

- The shoot day has a relative date and is planned around the sunset (ADR-0025).
- With Docker, the demo project is created at the first start (ADR-0036).

## Consequences

- The conflict engine is visible immediately, without entering data by hand.
