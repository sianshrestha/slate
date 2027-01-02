# Architecture decision records

Each file records one decision: its context, the decision, the alternatives I considered and the
consequences. Numbers follow the project's decision log. ADR-0001 to ADR-0003 are product
decisions made before any code (starting a new project, the film-planning domain, the name "Slate")
and are not repeated here.

| ADR                                                      | Decision                                                      |
| -------------------------------------------------------- | ------------------------------------------------------------- |
| [0004](0004-npm-workspaces-monorepo.md)                  | npm-workspaces monorepo (`client`, `server`, `shared`)        |
| [0005](0005-react-spa-with-vite.md)                      | React SPA built with Vite, not Next.js                        |
| [0006](0006-express-5-with-hand-built-layers.md)         | Express 5 with hand-built layers, not NestJS or Fastify       |
| [0007](0007-drizzle-orm.md)                              | Drizzle ORM, not Prisma                                       |
| [0008](0008-postgresql-in-production-pglite-in-tests.md) | PostgreSQL in production, PGlite in tests                     |
| [0009](0009-server-side-sessions-in-httponly-cookie.md)  | Server-side sessions in an httpOnly cookie                    |
| [0010](0010-open-meteo-backend-only-and-suncalc.md)      | Open-Meteo from the backend only, cached; suncalc for the sun |
| [0011](0011-conflict-rules-as-pure-functions.md)         | Conflict rules as pure functions on the server                |
| [0012](0012-no-uploads-no-email.md)                      | No uploads, no email                                          |
| [0013](0013-tailwind-v4-and-shadcn-ui.md)                | Tailwind CSS v4 and shadcn/ui                                 |
| [0014](0014-same-origin-deployment.md)                   | Same-origin deployment: Express serves the built SPA          |
| [0015](0015-reorder-by-replacing-full-order.md)          | Reorder by replacing the day's full order in one transaction  |
| [0016](0016-seeded-demo-project.md)                      | Seeded demo project for graders                               |
| [0017](0017-docker-compose-primary-run-path.md)          | Docker Compose as the primary run path                        |
| [0018](0018-optimistic-updates-with-tanstack-query.md)   | Optimistic updates via TanStack Query                         |
| [0019](0019-git-workflow.md)                             | Feature branches, pull requests, Conventional Commits         |
| [0025](0025-demo-day-relative-to-sunset.md)              | The demo day is planned around the sunset                     |
| [0026](0026-tooling-versions.md)                         | Node.js 24 LTS, TypeScript 6.0, ESLint 10                     |
| [0027](0027-times-of-a-shoot-day.md)                     | Times of a shoot day belong to the date of the call           |
| [0028](0028-timeline-in-real-minutes.md)                 | The timeline counts real minutes                              |
| [0029](0029-how-conditions-are-checked.md)               | How light and weather are compared with the plan              |
| [0030](0030-client-foundation.md)                        | Design tokens and the foundation of the client                |
| [0031](0031-login-and-dialogs-in-the-client.md)          | Login state and dialogs in the client                         |
| [0032](0032-planning-a-day-in-the-client.md)             | Drag and drop, saving and messages in the day planner         |
| [0033](0033-showing-light-and-weather.md)                | Light and weather in the planner and the list of days         |
| [0034](0034-printing-the-call-sheet.md)                  | Printing the call sheet from the browser                      |
| [0035](0035-progress-on-set.md)                          | Progress on set                                               |
| [0036](0036-what-the-docker-image-does.md)               | What happens when Slate starts with Docker                    |
