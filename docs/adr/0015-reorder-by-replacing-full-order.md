# ADR-0015: Reorder by replacing the day's full order in one transaction

- **Status:** Accepted
- **Date:** 2026-11-19

## Context

Drag-and-drop on the shoot-day planner changes the order of the day's shots, and the stored order
must never end up in a partial state.

## Decision

`PUT /days/:dayId/shots` with `{ shotIds: string[] }` replaces the day's whole order in one
transaction. A day holds fewer than 50 shots, so the payload size is irrelevant.

## Alternatives considered

- **Fractional / lexorank positions:** solve concurrent-editing problems this app does not have.
- **Per-item PATCH:** can leave partial states.

## Consequences

- Simple, atomic and easy to test: positions are always `0..n-1`, with no duplicates.
