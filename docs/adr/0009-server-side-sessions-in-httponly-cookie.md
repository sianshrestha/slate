# ADR-0009: Server-side sessions in an httpOnly cookie, not a JWT in localStorage

- **Status:** Accepted
- **Date:** 2026-11-19

## Context

Users sign in with email and password. How the login is kept between requests is a security
decision that an earlier course project of mine left open, so here it is made explicitly.

## Decision

`express-session` with a PostgreSQL session store. The cookie is `httpOnly`, `SameSite=Lax` and
`Secure` whenever the request came over HTTPS. The session is rotated on login and destroyed on
logout.

**CSRF reasoning:** the SPA is served from the same origin; `SameSite=Lax` stops the browser from
sending the cookie on cross-site POST, PUT, PATCH and DELETE requests; and the API only accepts
`application/json` bodies.

## Details settled during implementation (2026-12-23)

- **`Secure` follows the connection instead of the environment.** The first version of this decision
  said "`Secure` in production". `express-session` does not send a `Secure` cookie over plain HTTP,
  so nobody could log in to the production build at `http://localhost:3000`, which is how it is run
  with Docker. Behind a proxy that ends TLS, Express's `trust proxy` setting must be configured.
- **Passwords:** argon2id with 19 MiB memory, 2 passes and 1 lane; 10 to 128 characters, no rules
  about symbols or digits.
- **Guessing:** 5 failed logins per IP address in 15 minutes, then 429. An unknown e-mail address
  and a wrong password give the same answer after the same amount of hashing work.
- **Known limit:** counters are kept in memory, so they reset on a restart and are per process.
  That is enough for a single server.

## Alternatives considered

- **JWT in localStorage:** any XSS can steal it, and it cannot be revoked.
- **JWT in a cookie:** has the cookie's issues _and_ JWT's revocation problem, with no benefit for
  a single server.
- **OAuth:** needs client secrets.

## Consequences

- The session token is never reachable by JavaScript.
- Logout really revokes the session.
