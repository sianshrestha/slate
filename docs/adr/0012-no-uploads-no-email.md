# ADR-0012: No uploads, no email

- **Status:** Accepted
- **Date:** 2026-11-19

## Context

Neither file uploads nor email are in the acceptance criteria. In an earlier course project, both
(object storage and SMTP) caused infrastructure problems.

## Decision

Slate has no file uploads and sends no email.

## Consequences

- A whole class of setup failures (storage buckets, mail servers, credentials) is removed.
