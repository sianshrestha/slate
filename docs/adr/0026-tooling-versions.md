# ADR-0026: Tooling versions: Node.js 24 LTS, TypeScript 6.0, ESLint 10

- **Status:** Accepted
- **Date:** 2026-12-19

## Context

All dependencies are pinned to exact, current stable versions, checked with `npm view` when the
repository was scaffolded. In December 2026 three of the newest releases did not fit together:

- **TypeScript 7.1** (the native compiler) is the newest release, but `typescript-eslint` 8.76, which
  type-aware linting depends on, supports TypeScript `>=4.8.4 <6.1.0` only.
- **ESLint 9** is out of support; **ESLint 10** is current. `eslint-plugin-jsx-a11y` 6.10.2 still
  declares a peer range that ends at ESLint 9.
- **Node.js 26** is the newest LTS line; Node.js 24 is still an LTS line and is the version stated in
  the Phase 1 concept.

## Decision

- **Node.js 24 LTS** (`.nvmrc`; `engines` requires at least 24.15.0, the minimum of
  `eslint-plugin-jsdoc`).
- **TypeScript 6.0.3**, the newest version `typescript-eslint` supports.
- **ESLint 10.17.0**. An npm `overrides` entry lets `eslint-plugin-jsx-a11y` use it. I checked that
  its rules (for example `alt-text`, `anchor-is-valid`, `click-events-have-key-events`) report
  correctly under ESLint 10 before adopting it.

## Alternatives considered

- **TypeScript 7.1 without type-aware linting:** loses rules such as `no-floating-promises`.
- **ESLint 9:** satisfies every peer range but is no longer supported.
- **Node.js 26:** newer, but would change what the Phase 1 concept stated without a functional gain.

## Consequences

- Revisit TypeScript 7 when `typescript-eslint` supports it.
- Remove the `overrides` entry when `eslint-plugin-jsx-a11y` declares ESLint 10 support.
