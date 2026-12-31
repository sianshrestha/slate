# ADR-0034: Printing the call sheet

- **Status:** Accepted
- **Date:** 2026-12-31

## Context

The crew gets the call sheet on paper or as a PDF, usually the evening before the shoot. Unlike a
page on the screen, a printed sheet cannot correct itself, and nobody can see that something on it
is missing or old.

## Decision

- **The browser prints the page.** A print stylesheet makes an A4 sheet of the same page: no
  navigation, black on white, table head on every page, no row split across two pages. "Save as PDF"
  is part of every browser's print dialog.
- **Paper always gets the wide layout.** An A4 page is narrower than a tablet, so the breakpoints
  alone would print the phone layout. The variant `wide` in `styles/index.css` means "from tablets
  up, or on paper".
- **The colours for paper are tokens too.** They are replaced in one place, so components need no
  print colours. Icon and word carry the meaning of a warning.
- **"Print call sheet" waits** until the day, the check and every change from the planner have
  arrived.
- **The sheet says how old it is:** when it was printed and when the forecast was loaded. If light
  and weather could not be checked, that is printed as well.

## Alternatives considered

- **Creating a PDF on the server:** the same file for everybody, but needs a browser or a PDF
  library on the server and a second layout to maintain.
- **A PDF library in the browser:** also a second layout, and a large download.

## Consequences

- The result depends on the browser. It is checked in Chrome; browsers that do not support margin
  boxes print no page numbers.
- The browser's own print command (Ctrl+P) cannot be held back. The sheet then says "Not checked
  yet" if the check is still running.
- Layout on paper cannot be tested with jsdom; it is checked with PDFs of a short and a long day.
