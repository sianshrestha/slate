# ADR-0010: Open-Meteo, called only by the backend and cached for 60 minutes; sun times computed locally with suncalc

- **Status:** Accepted
- **Date:** 2026-11-19

## Context

The daylight and weather check needs an hourly forecast and exact sun times. The brief states that
the grader will not register for any third-party service, so no API key or account may be needed.

## Decision

- **Forecast:** Open-Meteo (no key, no account). It provides hourly precipitation probability, wind
  and cloud cover, and `timezone=auto`. It is called only by the server.
- **Sun times:** computed locally with `suncalc`. They are exact for any date, including dates beyond
  the 16-day forecast window.
- **Resilience:** 4-second timeout, a 60-minute cache with a stale-cache fallback, and an explicit
  `forecast.status` so the UI never presents stale data as fresh (an explicit anti-goal of the
  product).

## Details settled during implementation

- **Forecasts are offered up to 14 days ahead,** not 16, because the end of Open-Meteo's forecast has
  gaps (ADR-0029).
- **Forecasts are requested in UTC.** The timezone of a shoot day comes from the place search, which
  uses Open-Meteo as well. Local times are calculated by Slate itself (ADR-0028), so they are right
  on days with a clock change.
- **Place searches are cached for 60 minutes too,** in memory. Forecasts are cached in the database.

## Alternatives considered

- **OpenWeatherMap / WeatherAPI:** require API keys.
- **Calling Open-Meteo from the browser:** violates the brief.

## Consequences

- The project runs with no credentials anywhere.
- The UI must handle the forecast states (fresh, stale, unavailable, not yet available).
