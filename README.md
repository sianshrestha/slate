# Slate

[![CI](https://github.com/sianshrestha/slate/actions/workflows/ci.yml/badge.svg)](https://github.com/sianshrestha/slate/actions/workflows/ci.yml)

**Plan the shoot, print the call sheet, and know before you go whether the light and the weather will hold.**

Slate is a shoot planner for small film crews. You break a project into scenes and shots, drag the
shots into the order of a shoot day, and print an A4 call sheet. While you plan, Slate checks every
exterior shot against that day's sun times (sunset, golden hour, blue hour) and the hourly
[Open-Meteo](https://open-meteo.com/) forecast, and flags shots that will run out of light or into
rain or wind. A phone-friendly on-set mode lets the crew tick off shots as they are done.

Built for the course _Project: Java and Web Development_ (CSEBCSPJWD01) at IU International
University of Applied Sciences.

## Status

Early development. The API covers accounts, projects, scenes, shots, shoot days with their computed
timeline, the daylight and weather check, and the place search. The user interface covers
accounts, projects, scenes, shots, the day planner with its light and weather check, the
printable call sheet, and the on-set mode for phones.

## Stack

| Part      | Technology                                                               |
| --------- | ------------------------------------------------------------------------ |
| `client/` | React 19, TypeScript, Vite, TanStack Query, dnd-kit, Tailwind CSS v4     |
| `server/` | Node.js 24 LTS, Express 5, TypeScript, Drizzle ORM, PostgreSQL           |
| `shared/` | Zod schemas, shared types, the shoot-day timeline                        |
| Tooling   | npm workspaces, ESLint, Prettier, Husky, lint-staged, commitlint, Vitest |

No third-party accounts or API keys are needed: Open-Meteo is keyless and is called only by the
server.

## Setup

Setup instructions are coming with the first runnable version (Docker Compose and a local
Node.js + PostgreSQL path).

Requirements so far: Node.js 24 LTS (see `.nvmrc`) and npm.

```bash
npm install
npm run lint
npm run typecheck
npm test             # needs no database server and no internet
```

For development, with PostgreSQL running and the values of `.env.example` copied to `.env`:

```bash
npm run db:migrate
npm run dev          # app on http://localhost:5173, API on http://localhost:3000
```

## Decisions

Architecture decision records live in [`docs/adr/`](docs/adr/).

## Licence

[MIT](LICENSE) © 2026 Siddhanta Shrestha
