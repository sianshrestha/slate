# ADR-0008: PostgreSQL in production, PGlite in tests

- **Status:** Accepted
- **Date:** 2026-11-19

## Context

I chose PostgreSQL as the database. The test command must still run on any machine without a
database server or Docker: a test suite that fails during setup is a lesson I took from an earlier
course project.

## Decision

PostgreSQL for development and production. PGlite (real PostgreSQL compiled to WebAssembly,
running in-process) for database-backed tests.

## Alternatives considered

- **SQLite for tests:** dialect differences hide bugs.
- **Testcontainers:** needs Docker.
- **Mocking repositories everywhere:** does not test the SQL.

## Consequences

- `npm test` needs no server and no Docker.
- The tests still exercise real PostgreSQL behaviour: constraints, enums and transactions.
