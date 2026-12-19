# ADR-0009: Server-side sessions in an httpOnly cookie, not a JWT in localStorage

- **Status:** Accepted
- **Date:** 2026-11-19

## Context

Users sign in with email and password. How the login is kept between requests is a security
decision that an earlier course project of mine left open, so here it is made explicitly.

## Decision

`express-session` with a PostgreSQL session store. The cookie is `httpOnly`, `SameSite=Lax` and
`Secure` in production. The session is rotated on login and destroyed on logout.

**CSRF reasoning:** the SPA is served from the same origin; `SameSite=Lax` stops the browser from
sending the cookie on cross-site POST, PUT, PATCH and DELETE requests; and the API only accepts
`application/json` bodies.

## Alternatives considered

- **JWT in localStorage:** any XSS can steal it, and it cannot be revoked.
- **JWT in a cookie:** has the cookie's issues _and_ JWT's revocation problem, with no benefit for
  a single server.
- **OAuth:** needs client secrets.

## Consequences

- The session token is never reachable by JavaScript.
- Logout really revokes the session.
