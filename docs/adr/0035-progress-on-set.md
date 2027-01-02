# ADR-0035: Progress on set

- **Status:** Accepted
- **Date:** 2027-01-01

## Context

On set, the crew ticks off shots on a phone and wants to know whether the day is on time. The plan
(ADR-0028), the clock and the list of finished shots are not enough for that: if a shot ends 20
minutes late, the next one has just begun and the day would look almost on time again.

## Decision

- **The server stores when a shot was marked as done** (`done_at`). It is set and cleared together
  with the status, never by the client. Editing a finished shot does not change it.
- **The delay is measured at the last finished shot:** its time compared with the time in the plan
  up to which everything is done or cut. While the next shot is running, the delay only grows once
  that shot takes longer than estimated.
- **A cut shot saves its time.** It does not count in "6/10 done" either.
- **The calculation runs in the browser,** so it follows the clock without asking the server. It
  compares instants, so the phone may be in another timezone.
- **Marks appear at once.** Marks that are not saved yet are laid over the stored day. If one fails,
  only that one disappears, and a message says so.
- **"Done" and "Cut" are switches.** A second tap takes the mark back; there is no question first.
- **On-set mode always uses the night theme,** because a bright screen disturbs a night shoot.

## Alternatives considered

- **Only the clock and the plan:** needs no new column, but hides a delay after every finished shot.
- **A start and an end time for every shot:** more exact, but the crew would have to tap twice.
- **Writing marks into the cached day and restoring it on failure:** undoes later marks as well if
  an earlier one fails.

## Consequences

- The result is right if shots are ticked off when they end. Ticked off later, the day looks late.
- Breaks are not part of the plan, so a lunch break counts as a delay unless it is included in the
  estimate of a shot.
- More than twelve hours after the plan, no delay is shown.
