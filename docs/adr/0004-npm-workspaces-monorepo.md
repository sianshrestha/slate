# ADR-0004: npm-workspaces monorepo (`client`, `server`, `shared`)

- **Status:** Accepted
- **Date:** 2026-11-19

## Context

Phase 3 of the course requires one exported repository that runs. The client and the server must
agree on request and response shapes, and those Zod contracts need a common home.

## Decision

One repository with three npm workspaces: `client/` (React SPA), `server/` (Express API) and
`shared/` (Zod schemas, types and pure logic used by both).

## Alternatives considered

- **Separate repositories:** breaks the single Phase 3 export.
- **Turborepo / Nx:** tooling overhead for only three packages.

## Consequences

- One `npm install` at the root sets up everything; one archive contains the whole project.
- Contracts are defined once in `shared/` and imported by both sides.
