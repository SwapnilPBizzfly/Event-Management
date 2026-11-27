# Gather — Event Registration Platform

Gather is a responsive event discovery and registration app with participant accounts, organizer dashboards, PostgreSQL persistence, and transactional capacity protection.

## Stack and structure

- `frontend/`: React 19, Vite, React Router, TanStack Query, Axios
- `backend/`: Express, PostgreSQL (`pg`), JWT, bcrypt, Zod, Pino
- `backend/migrations/001_init.sql`: users, events, registrations, constraints and indexes
- `docker-compose.yml`: PostgreSQL, API, and production Nginx frontend

## Run with Docker

Install Docker Desktop and start its engine. Copy `.env.example` to `.env`, set a private `POSTGRES_PASSWORD` and a long random `JWT_SECRET`, then run:

```sh
docker compose up --build
```

The backend runs the initial migration before starting. Open **http://localhost:8080**; the API is at **http://localhost:4000/api/v1**. PostgreSQL data persists in the `postgres_data` volume.

## Local development

Requires Node.js 20+ and PostgreSQL 14+. Create a database named `gather`, set `DATABASE_URL` and `JWT_SECRET` (copy `.env.example` to `.env` in the backend directory and adjust values), then:

```sh
cd backend
npm install
npm run migrate
npm run dev
```

In another terminal:

```sh
cd frontend
npm install
npm run dev
```

Vite serves **http://localhost:5173** and proxies `/api` to port 4000. Set `VITE_API_URL` only when using a different API origin.

## API

All routes are prefixed `/api/v1`.

| Method | Path | Access |
|---|---|---|
| GET | `/health` | Public |
| POST | `/auth/register` | Public; name, email, password, role |
| POST | `/auth/login` | Public |
| GET | `/events?limit=12&offset=0` | Public, upcoming |
| GET | `/events/:id` | Public |
| POST | `/events` | Organizer |
| PUT | `/events/:id` | Event owner |
| DELETE | `/events/:id` | Event owner |
| GET | `/events/:id/registrations` | Event owner |
| POST | `/events/:id/register` | Participant |
| GET | `/registrations/me` | Participant |
| DELETE | `/registrations/:id` | Registration owner |

Send authenticated requests with `Authorization: Bearer <token>`. Event payload fields: `title`, `description`, `location`, `starts_at` (ISO date/time), and positive integer `capacity`.

## Database and concurrency

`npm run migrate` applies the idempotent initial schema. Event registration uses a transaction and locks its event row with `SELECT ... FOR UPDATE`, then checks event timing, duplicate registration, and capacity before insertion. A partial unique index provides an additional duplicate guard. Cancellation updates only the authenticated participant's active registration.

## Tests

Run the live API smoke checks with `cd backend && npm run smoke`. They verify authentication, role enforcement, event creation, concurrent capacity limits, duplicate prevention, and owner-only cancellation against the configured database. Jest integration tests are available with `npm install && npm test` and also require PostgreSQL.
