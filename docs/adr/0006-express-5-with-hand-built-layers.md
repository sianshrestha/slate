# ADR-0006: Express 5 with hand-built layers, not NestJS or Fastify

- **Status:** Accepted
- **Date:** 2026-11-19

## Context

The architecture of the backend is part of what the project has to demonstrate, so it should be
designed by me and visible in the code rather than supplied by a framework.

## Decision

Express 5, with layers I build myself: routes → controllers → services → repositories, plus a
pure `domain/` module without I/O. Express 5 forwards errors from async handlers natively, and it
is the most widely documented Node.js framework.

## Alternatives considered

- **NestJS:** the structure comes from framework decorators; steep for the timeline.
- **Fastify:** its plugin and encapsulation model is not needed at this size.

## Consequences

- Each layer can be explained on its own and tested on its own.
- Conventions (validation, error mapping, ownership checks) must be applied consistently by hand.
