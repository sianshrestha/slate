# ADR-0018: Optimistic updates via TanStack Query

- **Status:** Accepted
- **Date:** 2026-11-19

## Context

The two main interactive features, reordering shots and marking shots as done, must feel instant on
a phone on set.

## Decision

Use TanStack Query's optimistic updates for both.

## Details settled during implementation

- **Restoring the old state after a failure is not enough** when several changes are on their way: it
  would undo newer ones as well. New orders are therefore sent one after the other (ADR-0032), and
  marks that are not saved yet are laid over the stored day (ADR-0035).

## Consequences

- The UI updates before the server responds.
- A change that fails is taken back, and a message says so.
