# ADR-0013: Tailwind CSS v4 and shadcn/ui

- **Status:** Accepted; dialogs use the browser's own element, see ADR-0031
- **Date:** 2026-11-19

## Context

The UI must be mobile-first and accessible, and it must follow the Slate design system (its colour,
type and spacing tokens).

## Decision

Tailwind CSS v4 for styling and shadcn/ui for components. Mobile-first breakpoint prefixes make the
responsive intent readable in the markup. shadcn/ui components are copied into the repository, so
they are owned, editable code built on accessible Radix primitives. They are re-themed with the
Slate design tokens and never left at their defaults.

## Alternatives considered

- **Bootstrap:** generic look.
- **MUI:** heavy, recognisable Material look.
- **CSS Modules:** slower to build in the time available.

## Consequences

- Responsive behaviour is visible directly in the components.
- Component code lives in the repository and must be maintained like any other code.
