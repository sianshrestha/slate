# ADR-0033: Showing light and weather in the client

- **Status:** Accepted
- **Date:** 2026-12-30

## Context

The server checks a shoot day against light and weather and is the only source of warnings
(ADR-0011). The planner, however, shows new times at once and saves in the background (ADR-0032),
so for a moment there are warnings that belong to the order before. The list of shoot days should
show the worst finding of each day, but its API does not contain any findings.

## Decision

- **Warnings follow the saved order.** While a shot is dragged, a change is saved or the check runs,
  the previous findings are faded and the summary says "Checking …". The sun band shows the new
  times at once, because the light does not depend on the order.
- **If the check fails, old findings disappear** and an error with "Try again" takes their place.
  They would look like a check of the current plan.
- **"All clear" needs a complete check.** With a missing or old forecast the summary says "No
  problems found so far"; a day that could not be checked is called "Not checked".
- **The full sentences of a shot open below its chip**, in the flow of the page, on all sizes.
- **The list of shoot days loads the check of each day with shots separately**, after the list, and
  shares it with the planner through the query cache.
- **The sun band is hidden from screen readers.** The same times are text in the schedule and in the
  list of the light, which is also the key to the colours.

## Alternatives considered

- **Calculating the light rules in the browser as well:** immediate, but the rules would exist
  twice, or the sun calculation would have to be sent to every browser.
- **Findings as part of the list of days:** one request instead of several, but the list would wait
  for the forecast of every place, up to 4 seconds if the service does not answer.
- **A popover for the sentences:** covers the rows below, needs positioning that the content
  security policy (ADR-0030) partly blocks, and has no hover on phones.

## Consequences

- A list with many days sends as many requests. The server caches the forecast for 60 minutes, so
  the weather service hardly notices.
- During a drag the outline of a shot in the band can still show the result for the old position.
