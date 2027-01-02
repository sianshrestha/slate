# ADR-0025: The demo day has a relative date and is planned around the sunset

- **Status:** Accepted
- **Date:** 2026-12-19, extended 2027-01-02

## Context

The demo project (ADR-0016) had a fixed shoot day. Forecasts reach two weeks ahead, so a few weeks
later the demo would only ever say that there is no forecast. A fixed time of day also shows the
daylight conflict only in the season it was chosen for.

## Decision

- **The day is the next Saturday at least three days after the seed runs,** in Köln-Deutz. That is
  always covered by the forecast.
- **Scene 4 (exterior, day) starts 66 minutes before the sunset of that day,** rounded down to five
  minutes. Its three shots take 30 minutes each, so 4A is in golden hour and 4C runs past sunset.
  Shooting it at least 30 minutes earlier resolves the conflict.
- **Everything else is free of light problems:** the other scenes are interiors.
- **`npm run db:seed` restores the demo project** with a new date. It replaces only the project with
  that title in the demo account.
- **`npm run db:seed -- --today` plans a day that is under way:** six of eleven shots are done and
  the crew is twelve minutes behind. Otherwise the on-set mode (ADR-0035) could only be shown on the
  Saturday itself.

## Alternatives considered

- **A later fixed date:** has the same problem a few weeks later.
- **A recorded forecast in the running app:** would show weather that is not real.

## Consequences

- A test checks the conflict and its solution for every Saturday of a year.
- Warnings about rain and wind depend on the real forecast, so the demo cannot promise them.
- With `--today`, scene 4 is not planned around the sunset.
