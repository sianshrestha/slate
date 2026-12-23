# ADR-0028: The timeline counts real minutes

- **Status:** Accepted
- **Date:** 2026-12-23

## Context

The timeline turns the order of a day into start and end times. The browser shows it while a shot is
dragged, and the server checks daylight and weather against it. Shoot days store local wall-clock
times, and twice a year a local time happens twice or not at all.

## Decision

- One pure function in `shared/` computes the timeline for both sides.
- It converts the start of shooting to an instant once and then adds real minutes. Every entry
  carries the instants for calculations and the local times for display.
- A local time that happens twice means its first occurrence. A local time that is skipped moves
  forward by the length of the gap.
- The conversion uses `Intl`, which knows the clock changes of every timezone.
- Every scheduled shot counts, whatever its status. The timeline is the plan that progress on set is
  measured against.

## Alternatives considered

- **Adding minutes to the wall-clock time:** simpler, but an hour wrong after a clock change.
- **A date library:** one more dependency in the browser for about 40 lines of code.
- **Leaving out cut shots:** the planned times would move while shots are ticked off, and "minutes
  behind" would lose its reference.

## Consequences

- To take a cut shot out of the plan, it is removed from the day.
- During the night the clocks go back, two shots can show the same local time. Their instants differ.
