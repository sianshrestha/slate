# ADR-0014: Same-origin deployment: Express serves the built SPA

- **Status:** Accepted
- **Date:** 2026-11-19

## Context

The browser app and the API need to share a session cookie (ADR-0009).

## Decision

In production, Express serves the built SPA and the API (under `/api`) from one origin. In
development, the Vite dev server proxies `/api` to the API.

## Consequences

- No CORS configuration.
- Cookies work without `SameSite=None`.
- One container, one port.
