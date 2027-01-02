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

In development. The API covers accounts, projects, scenes, shots, shoot days with their computed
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

## Run it

### With Docker

Needs only Docker (Docker Desktop, or Docker Engine with Compose).

```bash
docker compose up --build
```

Then open <http://localhost:3000> and choose **Log in to the demo**. The first build takes a few
minutes, because it also runs all tests. If port 3000 is taken, set another one:
`SLATE_PORT=3001 docker compose up --build`.

`Ctrl+C` stops Slate and keeps the data. `docker compose down --volumes` also deletes the data.

### Without Docker

Needs Node.js 24 LTS (see `.nvmrc`) and PostgreSQL with an empty database, e.g. from
`createdb slate`.

```bash
npm install
cp .env.example .env   # then set DATABASE_URL to your database
npm run db:migrate
npm run db:seed        # demo account and project
npm run dev            # app on http://localhost:5173, API on http://localhost:3000
```

Run `npm run db:migrate` again after every update.

### Demo account

E-mail `demo@slate.test`, password `last-train-to-deutz`. It contains the short film _Last Train to
Deutz_ with a shoot day on one of the next Saturdays. Shot 4C runs past sunset on purpose: drag
scene 4 in front of scene 2, and the warning disappears.

The seed command restores the demo project and gives it a new date. With `--today` the day is under
way right now, which shows the on-set mode: six shots done, twelve minutes behind.

| With Docker                                                   | Without Docker               |
| ------------------------------------------------------------- | ---------------------------- |
| `docker compose exec app node server/dist/db/seed.js`         | `npm run db:seed`            |
| `docker compose exec app node server/dist/db/seed.js --today` | `npm run db:seed -- --today` |

## Checks

```bash
npm test               # needs no database server and no internet
npm run lint
npm run typecheck
```

## Decisions

Architecture decision records live in [`docs/adr/`](docs/adr/).

## Licence

[MIT](LICENSE) © 2026 Siddhanta Shrestha
