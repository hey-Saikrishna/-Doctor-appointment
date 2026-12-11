# Doctor Appointment Booking



The application is made of three main components:

Component	             Technology	                                  Purpose

Frontend    	   React + TypeScript + Vite	                      User interface
Backend	        Node.js + Express + TypeScript	                Business logic and APIs
Database	               PostgreSQL	                       Stores users, doctors and appointments

Responsive React + TypeScript frontend and Express + TypeScript API. The API
uses PostgreSQL for accounts and appointments when `DATABASE_URL` is set;
otherwise local development uses in-memory storage.

## Requirements

- Node.js 20+
- npm 10+

## Local setup

1. Copy `.env.example` to `.env`, set a private `JWT_SECRET`, and set
   `DATABASE_URL` to your PostgreSQL connection string. Keep `.env` private and
   never commit database credentials.
2. Install and start the API:

   ```sh
   npm --prefix services/api install
   npm --prefix services/api run dev
   ```

   The API listens on `http://localhost:4000`. It exposes `GET /api/health`.
3. In a second terminal, install and start the frontend:

   ```sh
   npm --prefix services/web install
   npm --prefix services/web run dev
   ```

   Open the URL printed by Vite (normally `http://localhost:5173`).

The API creates the `doctor_profiles`, `app_users`, and `app_appointments` tables and the
active-slot uniqueness index at startup. It syncs the sample doctor fixtures
into PostgreSQL on startup. Without `DATABASE_URL`, the API uses temporary
in-memory data and the same doctor fixtures.

## Tests and build

```sh
npm --prefix services/api test
npm --prefix services/api run build
npm --prefix services/web run build
```

The backend tests cover signup/login/logout, protected routes and appointment
ownership, input validation, and preventing two active bookings for the same
doctor/date/time. Tests use the in-memory store.

## API

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/api/health` | Public | Health check |
| POST | `/api/auth/signup` | Public | Create account and return bearer token |
| POST | `/api/auth/login` | Public | Sign in |
| POST | `/api/auth/logout` | Authenticated | Revoke current in-memory session |
| GET | `/api/auth/me` | Authenticated | Current account |
| GET | `/api/doctors` | Public | Browse; optional `?specialty=` and `?search=` |
| GET | `/api/doctors/:id` | Public | Doctor profile |
| GET | `/api/doctors/:id/slots?date=YYYY-MM-DD` | Public | Available booking slots |
| GET | `/api/appointments` | Authenticated | Current user's appointments |
| POST | `/api/appointments` | Authenticated | Book `{ doctorId, date, time }` |
| DELETE | `/api/appointments/:id` | Authenticated | Cancel own appointment |

PostgreSQL stores doctor profiles, user accounts, and appointments. Doctor
fixtures are upserted at startup, so changes to fixture data update the seeded
profiles. Production startup requires both `JWT_SECRET` and `DATABASE_URL`.
Active bearer tokens are held in memory and are invalidated when the API
process restarts.
