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

![Day planner: the shots of a day with their times, a band with the light of the day, and a warning that shot 4C runs past sunset](docs/images/day-planner.png)

## What it does

- **Scenes and shots:** size, lens, movement, duration and notes for every shot.
- **Day planner:** drag shots into order with the mouse, a finger or the keyboard. Times and wrap
  follow at once.
- **Light and weather:** warns about exterior day shots without daylight, night shots before dark, rain
  and gusts, and shows which shots are in golden hour.
- **Call sheet:** one page with everything the crew needs, made to be printed on A4.
- **On set:** tick off shots on a phone and see how far the day is behind or ahead.

| Call sheet                                                                                                                | On set                                                                                                             |
| ------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| <img src="docs/images/call-sheet.png" alt="Call sheet with call time, light, weather and the table of shots" width="480"> | <img src="docs/images/on-set.png" alt="On-set mode on a phone: 6 of 11 shots done, 12 minutes behind" width="240"> |

## Run it

### With Docker

Needs only Docker (Docker Desktop, or Docker Engine with Compose).

```bash
docker compose up --build
```

Then open <http://localhost:3000> and choose **Log in to the demo**. The first build takes a few
minutes, because it also runs all tests.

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

### If something does not work

| Problem                                                     | Solution                                                                                                             |
| ----------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `Cannot connect to the Docker daemon`                       | Start Docker Desktop and wait until it is running.                                                                   |
| `port is already allocated` or `address already in use`     | Choose another port: `SLATE_PORT=3001 docker compose up --build`.                                                    |
| Docker stops during the tests with `cannot allocate memory` | Give Docker at least 4 GB of memory (Docker Desktop: Settings, Resources).                                           |
| The demo day is in the past                                 | Run the seed command above.                                                                                          |
| Everybody is logged out after a restart of the container    | Expected. Set `SESSION_SECRET` to a random value of at least 32 characters to avoid it.                              |
| `DATABASE_URL is not set`                                   | Without Docker: create `.env` from `.env.example` in the main folder.                                                |
| `relation "users" does not exist` or a missing column       | Without Docker: run `npm run db:migrate`.                                                                            |
| "Forecast later" or "No forecast"                           | The day is more than 14 days ahead, or Open-Meteo cannot be reached. Everything else works, including the sun times. |

## Tests and checks

Needs only Node.js 24: no database server, and no internet after `npm install`.

```bash
npm install
npm test                 # all tests
npm run test:coverage    # the same with a coverage report in coverage/
npm run lint
npm run typecheck
```

The same checks run on every pull request.

## How it is built

| Part      | Technology                                                               |
| --------- | ------------------------------------------------------------------------ |
| `client/` | React 19, TypeScript, Vite, TanStack Query, dnd-kit, Tailwind CSS v4     |
| `server/` | Node.js 24 LTS, Express 5, TypeScript, Drizzle ORM, PostgreSQL           |
| `shared/` | Zod schemas, shared types, the shoot-day timeline                        |
| Tooling   | npm workspaces, ESLint, Prettier, Husky, lint-staged, commitlint, Vitest |

No third-party accounts or API keys are needed: Open-Meteo is keyless and is called only by the
server.

- [Architecture](docs/architecture.md): structure, data model, API and security
- [Decision records](docs/adr/README.md): what was decided, why, and what was rejected

Weather data by [Open-Meteo.com](https://open-meteo.com/) (CC BY 4.0).

## Licence

[MIT](LICENSE) © 2026 Siddhanta Shrestha
