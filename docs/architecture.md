# Architecture

How Slate is built, and where to find what. The reasons behind it are in the
[decision records](adr/README.md).

## Overview

```mermaid
flowchart LR
  subgraph browser["Browser: phone, tablet, desktop"]
    client["React app<br/>pages, forms, query cache"]
  end
  subgraph server["Express server"]
    api["API under /api"]
    files["Files of the built client"]
  end
  db[("PostgreSQL")]
  weather["Open-Meteo<br/>forecast and place search"]

  client -- "JSON, session cookie" --> api
  files -. "delivers" .-> client
  api --> db
  api -- "HTTPS, cached" --> weather
```

- **One address.** The server delivers the client and answers the API, so there is no CORS and the
  session cookie simply works ([ADR-0014](adr/0014-same-origin-deployment.md)). In development, Vite
  delivers the client and passes `/api` on.
- **The browser talks only to Slate.** The server loads forecasts and places and caches them
  ([ADR-0010](adr/0010-open-meteo-backend-only-and-suncalc.md)).
- **Contracts are written once.** `shared/` holds the Zod schemas. The server checks requests with
  them, the client its forms and every answer, and the types of both come from them.

## Folders

| Folder                         | Content                                                                            |
| ------------------------------ | ---------------------------------------------------------------------------------- |
| `shared/src/schemas/`          | What the API accepts and returns                                                   |
| `shared/src/timeline.ts`       | Start and end of every shot of a day; used by client and server                    |
| `shared/src/localTime.ts`      | Conversion between instants and local times, including clock changes               |
| `server/src/routes/`           | Addresses, and the checks that run before a controller                             |
| `server/src/controllers/`      | Translate between HTTP and services                                                |
| `server/src/services/`         | What a user can do, including who owns what                                        |
| `server/src/repositories/`     | All SQL (Drizzle)                                                                  |
| `server/src/domain/`           | Sun, rules and conditions of a day; pure functions without input or output         |
| `server/src/integrations/`     | The only code that calls Open-Meteo                                                |
| `server/src/db/`               | Schema, migrations, demo project                                                   |
| `client/src/features/`         | One folder per part of the app: pages, components and queries that belong together |
| `client/src/components/`       | Components of the design system                                                    |
| `client/src/styles/tokens.css` | Every colour, size and shadow                                                      |

## The server

Each layer uses only the ones below it ([ADR-0006](adr/0006-express-5-with-hand-built-layers.md)):

```mermaid
flowchart TB
  middleware["Middleware<br/>security headers, session, login, validation"]
  routes["Routes"] --> controllers["Controllers"] --> services["Services"]
  middleware --> routes
  services --> repositories["Repositories"] --> db[("PostgreSQL")]
  services --> domain["Domain<br/>sun, rules"]
  services --> integrations["Integrations"] --> weather["Open-Meteo"]
```

`createApp()` in `server/src/app.ts` puts the parts together. Database, clock, forecast and place
search are passed in, so tests replace them without tricks.

### Example: checking a shoot day

What happens on `GET /api/days/:dayId/conditions`:

```mermaid
sequenceDiagram
  participant C as Client
  participant S as Conditions service
  participant D as Shoot day service
  participant F as Forecast service
  participant O as Open-Meteo
  participant R as Domain

  C->>S: check this day
  S->>D: load the day
  D-->>S: shots and timeline, or 404 if it belongs to somebody else
  S->>F: forecast for date and place
  alt cached for less than 60 minutes
    F-->>S: stored forecast
  else
    F->>O: load (at most 4 seconds)
    O-->>F: hours, or a failure
    F-->>S: new forecast, or the old one marked as stale, or none
  end
  S->>R: day and forecast
  R-->>S: sun times, light, findings
  S-->>C: conditions
```

The rules compare each **exterior** shot with the light and the weather
([ADR-0011](adr/0011-conflict-rules-as-pure-functions.md),
[ADR-0029](adr/0029-how-conditions-are-checked.md)):

| Finding       | When                                                                              |
| ------------- | --------------------------------------------------------------------------------- |
| No daylight   | A day shot starts before sunrise or ends after sunset                             |
| Not dark      | A night shot overlaps daylight or civil twilight                                  |
| Off twilight  | A dawn or dusk shot is not completely within 30 minutes of sunrise or sunset      |
| Rain risk     | An hour during the shot has a chance of rain of 50% or more                       |
| Strong gusts  | An hour during the shot has gusts of 40 km/h or more                              |
| Golden hour   | The shot overlaps golden hour: good news                                          |
| Runs over     | The whole day, interiors included, ends after the planned wrap                    |
| Forecast gaps | The forecast is missing, old or incomplete, so that no plan looks safe by mistake |

## The data

```mermaid
erDiagram
  users ||--o{ projects : owns
  projects ||--o{ scenes : has
  projects ||--o{ shoot_days : has
  scenes ||--o{ shots : has
  shoot_days ||--o{ day_shots : "orders"
  shots ||--o| day_shots : "is scheduled by"

  users {
    uuid id
    citext email "unique"
    text password_hash "argon2id"
  }
  scenes {
    text number "unique in the project"
    enum setting "INT, EXT"
    enum time_of_day "DAY, NIGHT, DAWN, DUSK"
  }
  shots {
    text code "unique in the scene"
    int est_minutes "1 to 480"
    enum status "PLANNED, DONE, CUT"
    timestamptz done_at "only if DONE"
  }
  shoot_days {
    date date "local"
    time call_time "local"
    time shooting_starts "local"
    text timezone "IANA"
  }
  day_shots {
    int position "unique in the day"
  }
```

Two more tables stand alone: `session` (logins) and `weather_cache` (forecasts).

- **The database protects the rules too,** with unique constraints, checks and foreign keys that
  delete children with their parent.
- **Times are stored as the clock at the location shows them,** together with the timezone
  ([ADR-0027](adr/0027-times-of-a-shoot-day.md), [ADR-0028](adr/0028-timeline-in-real-minutes.md)).
- **The start and end of a shot are not stored.** They follow from the order and the durations, so
  they cannot contradict each other.

## The client

- **Data from the server lives in the query cache** (TanStack Query) and nowhere else. Forms have
  their own state, and the address says which page is open.
- **Changes show at once** when shots are moved or ticked off. They are saved in the background and
  taken back with a message if that fails ([ADR-0032](adr/0032-planning-a-day-in-the-client.md),
  [ADR-0035](adr/0035-progress-on-set.md)).
- **Layouts start at phone width.** From 768 px lists become tables, from 1024 px the planner shows
  three columns. Paper has its own rules ([ADR-0034](adr/0034-printing-the-call-sheet.md)).
- **Two themes:** day for planning, night for the set.

## The API

All addresses start with `/api`. Everything except `/auth` needs a login.

| Method and address                                             | Purpose                                  |
| -------------------------------------------------------------- | ---------------------------------------- |
| `POST /auth/register`, `POST /auth/login`, `POST /auth/logout` | Accounts and sessions                    |
| `GET /auth/me`                                                 | Who is logged in                         |
| `GET /projects`, `POST /projects`                              | List, create                             |
| `GET`, `PATCH`, `DELETE /projects/:projectId`                  | Read, change, delete                     |
| `GET`, `POST /projects/:projectId/scenes`                      | Scenes with their shots; create          |
| `PATCH`, `DELETE /scenes/:sceneId`                             | Change, delete                           |
| `POST /scenes/:sceneId/shots`                                  | Create a shot                            |
| `PATCH`, `DELETE /shots/:shotId`                               | Change (also done or cut), delete        |
| `GET`, `POST /projects/:projectId/days`                        | Shoot days; create                       |
| `GET`, `PATCH`, `DELETE /days/:dayId`                          | Day with shots and times; change, delete |
| `PUT /days/:dayId/shots`                                       | Replace the whole order of the day       |
| `GET /days/:dayId/conditions`                                  | Check against light and weather          |
| `GET /places?q=`                                               | Place search                             |

Errors always look the same: `{ "error": { "code", "message", "details"? } }`. The message can be
shown to the user; `details` names the fields that are wrong.

## Security

- Passwords are hashed with argon2id. Sessions are stored on the server, the cookie is not readable
  for scripts ([ADR-0009](adr/0009-server-side-sessions-in-httponly-cookie.md)).
- Data of other users is answered with 404, exactly like data that does not exist.
- After five failed logins in 15 minutes, further attempts from that address are refused.
- A content security policy allows only files from Slate's own address
  ([ADR-0030](adr/0030-client-foundation.md)).
- The log contains neither cookies nor request bodies.

## Tests

| What                 | How                                                                     |
| -------------------- | ----------------------------------------------------------------------- |
| Timeline, sun, rules | Plain function calls with fixed dates, including clock changes          |
| API and database     | Real requests to the app on PostgreSQL inside the test process (PGlite) |
| Client               | Whole pages in a simulated browser (jsdom), with a simulated API (MSW)  |
| Docker               | CI builds the image, starts it and logs in                              |

No test needs a database server or the internet, except the last one
([ADR-0008](adr/0008-postgresql-in-production-pglite-in-tests.md)).
