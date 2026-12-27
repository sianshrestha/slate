# ADR-0029: How light and weather are compared with the plan

- **Status:** Accepted
- **Date:** 2026-12-23

## Context

ADR-0010 and ADR-0011 decided where sun times and forecasts come from and where the rules live.
Working with the real services showed details that decide whether a warning is right.

## Decision

**Forecast**

- Open-Meteo stamps rain and gusts with the end of the hour they describe, but temperature, clouds
  and wind with the moment itself. The mapper shifts rain and gusts, so every value belongs to the
  hour that begins at `start`.
- The final day of the 16-day forecast is nearly empty. A forecast is offered up to 14 days ahead,
  and a notice appears if it does not cover all outdoor shots.
- After a failure, the same forecast is not requested again for one minute. Otherwise every change
  of the order would wait 4 seconds while the service hangs.

**Light**

- Night shots are compared with darkness on both sides of the night, not only with dusk. A shot at
  05:00 is dark, a shot that runs into the morning is not.
- Dawn and dusk shots must lie completely within 30 minutes of sunrise or sunset.
- Where the sun does not rise or set, the light follows from its height over the day.
- Sun times are rounded to the minute, as they are shown.

**Shots**

- Cut shots keep their time in the plan (ADR-0028) but get no warnings.
- The wind rule uses gusts, because they are what disturbs sound and drones.

## Consequences

- A missing, old or incomplete forecast always produces a notice. A plan never looks safe only
  because there was nothing to compare it with.
