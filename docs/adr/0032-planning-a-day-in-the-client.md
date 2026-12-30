# ADR-0032: Drag and drop, saving and messages in the day planner

- **Status:** Accepted
- **Date:** 2026-12-30

## Context

The planner has to work with a mouse, a finger and the keyboard, and show every change at once
(ADR-0018). Each change is saved as the complete order of the day (ADR-0015). Two changes in quick
succession can therefore overwrite each other if their requests arrive in the wrong order.

## Decision

- **dnd-kit 6** (`@dnd-kit/core`, `@dnd-kit/sortable`) moves the shots. A touch has to be held for
  150 ms, so that scrolling does not move anything. Every drag also has buttons that do the same:
  up, down, add and take off.
- While a shot is dragged, the shared `computeTimeline` already shows the times a drop would lead
  to. Screen readers hear the position and the time.
- **Changes of a day are sent one after the other.** Only the last one decides what is shown: if it
  fails, the stored order comes back with a message; if an older one fails, nothing happens, because
  the newer one contains the whole order anyway.
- **Messages** come from a small component of our own. Errors stay until they are closed.

## Alternatives considered

- **`@dnd-kit/react`:** the successor of dnd-kit 6, but still before version 1.0.
- **Sending changes at the same time:** an older order could arrive last and win.
- **Cancelling the older request:** the server may already have stored it, so the browser could not
  know which order is saved.
- **A toast library:** adds a dependency, and has to pass the content security policy (ADR-0030),
  for one message at a time.

## Consequences

- dnd-kit 6 gets hardly any updates. Only `features/schedule` uses it, so a change stays local.
- Tests simulate the layout for dragging, because jsdom has none. Real drags are checked in a
  browser.
