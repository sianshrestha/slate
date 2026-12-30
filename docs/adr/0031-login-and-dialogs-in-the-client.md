# ADR-0031: Login state and dialogs in the client

- **Status:** Accepted
- **Date:** 2026-12-30

## Context

The session is an httpOnly cookie (ADR-0009), so scripts in the browser cannot see whether somebody
is logged in. The client still has to choose between the login page and the app, and it must not show
one user's data to the next user of the same device.

The client also needs its first dialogs. ADR-0013 chose shadcn/ui, whose dialog is built on Radix.
Radix locks the page behind the dialog by adding a `<style>` element, which the server's content
security policy forbids.

## Decision

- **Login state:** the client asks `GET /api/auth/me` and keeps the answer in the query cache. "Not
  logged in" is an answer; a server that cannot be reached is an error with a retry, not a logout.
- **Expired sessions:** the query client watches every call. The first refusal with
  `UNAUTHENTICATED` ends the login, and the guard shows the login page and returns afterwards.
- **Change of user:** login, registration and logout empty the rest of the cache.
- **Dialogs:** the browser's own `<dialog>` with `showModal()`. It keeps the focus inside, closes on
  Escape, returns the focus and makes the page behind it inert, without a dependency.
- **Forms:** React Hook Form with the Zod schemas the API uses too. Messages of the API about a field
  appear beside that field.

## Alternatives considered

- **A flag in `localStorage`:** can disagree with the cookie, and then the app is wrong about it.
- **Radix dialog with `'unsafe-inline'` styles in the policy:** weakens the protection of the whole
  app for one component.
- **Radix dialog with a nonce:** needs a new value in every delivered page, while the client is a set
  of static files.

## Consequences

- Guards only choose the page. The API checks every request itself.
- The first page waits for the answer to `/auth/me`.
- jsdom has no `showModal()`, so component tests use a small stand-in. Focus and Escape were checked
  in a real browser instead.
- Other shadcn/ui components can still be used, if they work under the policy.
