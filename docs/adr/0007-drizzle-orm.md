# ADR-0007: Drizzle ORM, not Prisma

- **Status:** Accepted
- **Date:** 2026-11-19

## Context

The server needs typed database access that works the same against a real PostgreSQL server and
against PGlite in tests (ADR-0008).

## Decision

Drizzle ORM with drizzle-kit migrations: SQL-like typed queries, schema written in TypeScript, no
generated client and no engine binary, and the same API on `node-postgres` and PGlite.

## Alternatives considered

- **Prisma:** code-generation step, engine binary, weak PGlite support.
- **Raw `pg`:** no types.

## Consequences

- Queries read close to SQL and are type-checked.
- Migrations are generated SQL files committed to the repository.
