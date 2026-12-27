# ADR-0030: Design tokens and the foundation of the client

- **Status:** Accepted
- **Date:** 2026-12-27

## Context

ADR-0005, ADR-0013 and ADR-0018 chose React, Tailwind CSS and TanStack Query. Building the first
page raised the question of how the design system, the API contracts and the server's content
security policy are enforced in the client.

## Decision

**Design tokens**

- Every colour, font size, radius and shadow has its value in `client/src/styles/tokens.css` and
  nowhere else. Tailwind's own palette is removed, so a class with a colour that is not a token has
  no effect.
- The day and night themes are two sets of the same variables, chosen by `data-theme`. Night belongs
  to on-set mode. It is not a switch for taste, because the theme follows the light.
- A test calculates the contrast of all text colours from this file (WCAG AA, 4.5:1).

**API**

- One function calls the API. It checks every answer against the Zod schema the server's types come
  from, and turns every failure into one kind of error with a message for the user.
- A failed query is repeated once if the network or the server failed, never if the API refused it.
- Queries run even if the browser reports that it is offline, because Slate can run on the same
  computer.

**Content security policy**

- The server allows only files from its own address. The build therefore inlines nothing, the fonts
  are part of it, and Zod is told not to compile its checks.

## Alternatives considered

- **Tokens in JavaScript:** a theme switch would have to render the whole app again.
- **Trusting the API's answers:** a mismatch would surface later as a broken page, far from its cause.
- **Allowing `unsafe-eval` and `unsafe-inline`:** gives up the protection against injected scripts
  for convenience.

## Consequences

- A library that inserts `<style>` elements does not work under the policy. This has to be checked
  before a component for dialogs or toasts is added.
- A new colour needs a value in both themes.
