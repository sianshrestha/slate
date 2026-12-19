# ADR-0018: Optimistic updates via TanStack Query

- **Status:** Accepted
- **Date:** 2026-11-19

## Context

The two main interactive features, reordering shots and marking shots as done, must feel instant on
a phone on set.

## Decision

Use TanStack Query's optimistic updates for both.

## Consequences

- The UI updates before the server responds.
- Rollback on failure is built in.
