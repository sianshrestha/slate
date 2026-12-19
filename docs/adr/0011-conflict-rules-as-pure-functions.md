# ADR-0011: Conflict rules as pure functions on the server

- **Status:** Accepted
- **Date:** 2026-11-19

## Context

The daylight and weather warnings are the core logic of the app. They must be correct, repeatable
and testable.

## Decision

The conflict rules are pure functions in the server's `domain/` layer. They are the single source
of truth; the client only displays their results. `shared/timeline.ts` is shared so that
drag-and-drop previews are instant, but the authoritative warnings come from the server.

## Consequences

- The rules can be tested with fixed dates and coordinates.
- The client cannot drift from the server's view of a conflict.
