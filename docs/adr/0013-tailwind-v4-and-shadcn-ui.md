# ADR-0013: Tailwind CSS v4 and shadcn/ui

- **Status:** Accepted; built without Radix, see the details below
- **Date:** 2026-11-19

## Context

The UI must be mobile-first and accessible, and it must follow the Slate design system (its colour,
type and spacing tokens).

## Decision

Tailwind CSS v4 for styling and shadcn/ui for components. Mobile-first breakpoint prefixes make the
responsive intent readable in the markup. shadcn/ui components are copied into the repository, so
they are owned, editable code built on accessible Radix primitives. They are re-themed with the
Slate design tokens and never left at their defaults.

## Details settled during implementation

- **The components follow the pattern of shadcn/ui, but none is built on Radix.** Variants and class
  names work as in shadcn/ui, and the code is in `client/src/components/ui`. Where Radix would have
  been needed, the browser already has an accessible element: `<dialog>`, `<select>`, `<button>`. The
  first reason was the content security policy (ADR-0031).

## Alternatives considered

- **Bootstrap:** generic look.
- **MUI:** heavy, recognisable Material look.
- **CSS Modules:** slower to build in the time available.

## Consequences

- Responsive behaviour is visible directly in the components.
- Component code lives in the repository and must be maintained like any other code.
