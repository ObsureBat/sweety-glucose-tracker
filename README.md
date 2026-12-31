# Sweety

![React](https://img.shields.io/badge/UI-React-087f78) ![Express](https://img.shields.io/badge/API-Express-193349) ![PostgreSQL](https://img.shields.io/badge/Database-PostgreSQL-35669a)

Sweety is a personal blood glucose journal. Record up to four readings a day, correct mistakes and compare a day with the month so far or the previous month.

![Dashboard with three readings and one open slot](docs/screenshots/03-dashboard.png)

## Run with Docker Compose

Install Git and Docker with Compose v2. The commands below work in PowerShell and Bash.

~~~sh
git clone https://github.com/ObsureBat/sweety-glucose-tracker.git
cd sweety-glucose-tracker
cp .env.example .env
~~~

Set `DB_PASSWORD` and `JWT_SECRET` in the root `.env` to two different random strings. With Node installed, run this twice to generate them, or use a password manager.

~~~sh
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
~~~

~~~sh
docker compose up --build -d --wait
docker compose exec server npm run seed
~~~

Open [localhost:5180](http://localhost:5180). If the port is busy, change `WEB_PORT` before starting. The client proxies API calls to Express. PostgreSQL initializes the schema when its data volume is first created. Run `docker compose down` to stop the stack and keep the data.

### Try the demo

Sign in with **demo@sweety.example** and **SweetyDemo123!**. Use these public credentials only for local sample data. Running the seed twice on the same day skips existing slots.

1. Add a dinner reading, then edit it. Check how the daily average changes.
2. Open History, filter by After lunch and try the CSV export.
3. In Reports, switch between the three periods. Choose a date before the sample data to see an empty day.

## Run locally without Docker

Use Node.js 24 with npm and a running PostgreSQL 17 instance. From the repository root, create an empty database and load the schema once. Substitute your PostgreSQL role and port if different.

~~~sh
createdb -h 127.0.0.1 -p 5432 -U postgres sweety
psql -h 127.0.0.1 -p 5432 -U postgres -d sweety -v ON_ERROR_STOP=1 -f server/schema.sql
cp server/.env.example server/.env
cp client/.env.example client/.env
~~~

In `server/.env`, set `DB_HOST=127.0.0.1`, `DB_PORT=5432` (the example uses 5433), `DB_USER=postgres`, `DB_NAME=sweety` and the matching `DB_PASSWORD`. Set a fresh random `JWT_SECRET` as above. Leave `PORT=5000` and `NODE_ENV=development`. The client uses `VITE_API_URL=http://localhost:5000/api`. Keep all real environment files out of Git.

Start the API in one terminal. Skip the seed command for an empty journal.

~~~sh
cd server
npm ci
npm run seed
npm start
~~~

Start React in another terminal from the repository root, then open [localhost:5173](http://localhost:5173).

~~~sh
cd client
npm ci
npm run dev
~~~

## Tests and build

After local setup, run each command from the indicated directory. The backend suite needs a working PostgreSQL connection and permission to create temporary tables. Use a local development database.

| Directory | Command | Coverage |
| --- | --- | --- |
| server | `npm test` | 36 Node and Supertest tests covering authentication, ownership, validation, reports and seeding |
| client | `npm test` | 15 Vitest and React Testing Library tests for the reading dialog in jsdom |
| client | `npm run build` | Vite production build in client/dist |

## How it works

React pages live in [client/src/pages](client/src/pages). The [API client](client/src/services/api.js) calls [Express routes](server/routes) under `/api`. Passwords are hashed with bcrypt. A signed JWT travels in an HTTP-only cookie. Protected queries use the signed-in user's ID. The [PostgreSQL schema](server/schema.sql) enforces one entry per user, date and slot.

| Method | Path under /api | Purpose |
| --- | --- | --- |
| POST | /register, /login, /logout | Create an account, sign in or end a session |
| GET | /me | Restore the current session |
| GET | /readings?page=1&limit=10 | Browse the user's readings |
| POST | /readings | Add a reading |
| PUT, DELETE | /readings/:id | Update or remove an owned reading |
| GET | /reports?date=2026-10-15 | Get all three periods for a selected date |

Example POST or PUT body

~~~json
{"date":"2026-10-15","timeSlot":"After lunch","value":118}
~~~

## Notes

- Dates use Asia/Kolkata. Future dates are rejected. Each slot accepts one integer from 40 through 600 mg/dL. The four slots are Morning (fasting), After breakfast, After lunch and After dinner.
- For 15 October 2026, Daily covers 15 October, Month to date covers 1–15 October and Previous month covers 1–30 September. Each period shows the count, lowest, highest and mean rounded to one decimal. Each recorded value counts once. Missing slots never count as zero.
- This local demo uses sample data and provides no medical interpretation. Before hosting it with real data, I would add HTTPS, login rate limits and a backup and recovery plan. I would also add browser tests for the full sign-in and editing flow.

## Screenshots

<details>
<summary>Account and readings</summary>

<img src="docs/screenshots/01-login.png" alt="login" width="920">
<img src="docs/screenshots/02-register.png" alt="register" width="920">
<img src="docs/screenshots/04-add-reading.png" alt="add reading" width="920">
<img src="docs/screenshots/05-edit-reading.png" alt="edit reading" width="920">
<img src="docs/screenshots/06-delete-reading.png" alt="delete reading" width="920">
<img src="docs/screenshots/15-empty-dashboard.png" alt="empty dashboard" width="920">

</details>

<details>
<summary>History and reports</summary>

<img src="docs/screenshots/07-history.png" alt="history" width="920">
<img src="docs/screenshots/08-filtered-history.png" alt="filtered history" width="920">
<img src="docs/screenshots/09-daily-report.png" alt="daily report" width="920">
<img src="docs/screenshots/10-month-to-date.png" alt="month to date" width="920">
<img src="docs/screenshots/11-previous-month.png" alt="previous month" width="920">

</details>

<details>
<summary>Mobile screens</summary>

<img src="docs/screenshots/12-mobile-dashboard.png" alt="mobile dashboard" width="260">
<img src="docs/screenshots/13-mobile-history.png" alt="mobile history" width="260">
<img src="docs/screenshots/14-mobile-reports.png" alt="mobile reports" width="260">

</details>
