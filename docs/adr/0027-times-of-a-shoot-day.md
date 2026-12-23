# ADR-0027: Times of a shoot day belong to the date of the call

- **Status:** Accepted
- **Date:** 2026-12-23

## Context

A shoot day stores one date and up to three wall-clock times: call, start of shooting and planned
wrap. Night shoots cross midnight, so a time alone does not say which date it belongs to. The
timeline and the daylight check need one clear reading.

## Decision

- The date is the local date of the call **and** of the start of shooting. Shooting cannot start
  before the call.
- A planned wrap earlier than the start of shooting means **after midnight**.
- The weather point (name, coordinates, timezone) is always changed as a whole, so the timezone
  always fits the coordinates.

## Alternatives considered

- **Full date and time for each field:** more to fill in and more ways to enter contradictions, for
  a case that only concerns the wrap.
- **Reading an earlier start of shooting as the next day as well:** a typing mistake would silently
  move the whole schedule by almost a day.

## Consequences

- Night shoots work without extra fields.
- A call shortly before midnight with shooting after midnight is entered with a call time of 00:00
  or later on the next date.
