# ADR-0005: React SPA built with Vite, not Next.js

- **Status:** Accepted
- **Date:** 2026-11-19

## Context

The brief asks for a visible split between front end and back end, with JavaScript interactions
against the backend I develop myself.

## Decision

The client is a React single-page app built with Vite. It talks to the Express API over JSON.

## Alternatives considered

- **Next.js:** a second server runtime; its route handlers blur the backend boundary.
- **Create React App:** deprecated.

## Consequences

- The front-end/back-end split is clean and easy to show.
- The SPA builds to static files that the API server can serve (see ADR-0014).
