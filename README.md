# Ghumo India

Travel booking platform for thoughtfully planned journeys across India. The project keeps the React frontend and Express API in separate folders.

## Current project status

- **Frontend:** React, Vite, Tailwind CSS, React Router and Axios are configured. The homepage and package catalogue read live package data from the API. Customers can filter packages, see itinerary and inclusions/exclusions, while protected Admin screens manage packages.
- **Bookings:** Signed-in customers can book a package with a travel date, traveller details, hotel preference and arrival/transfer requests. The API snapshots server-side package pricing, creates a unique reference, prevents duplicate submits with an idempotency key, supports customer booking history and Admin trip-status updates, and keeps payment status `UNPAID` until a future payment-verification flow is implemented.
- **Authentication:** Customer registration and login use bcrypt password hashes and JWTs in HTTP-only cookies. The frontend includes sign-in, registration and role-protected account routes.
- **Sample content:** The Ayodhya destination and three starter packages are inserted by the Prisma seed script. Future destination cards and homepage testimonials remain illustrative and are kept in `frontend/src/data/sampleHomeData.js`. Varanasi, Jaipur and Kerala are marked as coming soon.
- **Ayodhya imagery:** The homepage hero, Ayodhya destination card, package cards and authentication panels use the supplied local images in `frontend/public/images`.
- **Backend:** Express APIs include authentication, destination/package browsing and Admin-only package management. Health check: `GET /api/health` at `http://localhost:4000/api/health`.
- **Database:** Prisma 7 is configured for MySQL through its MariaDB driver adapter. Migrations create users, destinations, packages, day-by-day itineraries, bookings and traveller records. Applying migrations and seed data requires a reachable MySQL server and local environment settings.
- **Authorization:** Public registration always creates a Customer. Admin and Staff roles must be assigned through trusted server-side provisioning; the public registration API rejects role fields. Backend authorization middleware reads the user's current role from MySQL.
- **Not implemented yet:** Booking/payment flows and the remaining API/database models are planned follow-up work. No payment success is simulated.

## Requirements

- Node.js 20.19 or newer (22.x recommended)
- MySQL 8 or compatible MySQL server for migrations and database work

## Install dependencies

In Windows PowerShell, use `npm.cmd` if the execution policy blocks `npm`:

```powershell
cd frontend
npm.cmd install
cd ..\backend
npm.cmd install
```

## Configure the database

From the backend folder, copy the example environment file and edit the local values:

```powershell
Copy-Item .env.example .env
```

Set `DATABASE_URL` to your MySQL connection and replace `JWT_SECRET` with a cryptographically random value of at least 32 bytes. Generate one in PowerShell with:

```powershell
node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"
```

Set `FRONTEND_URL` to the exact frontend origin. In production, serve the API over HTTPS; session cookies are then marked `Secure`. The default `SameSite=Lax` is appropriate for same-site deployments. If the frontend and API are on different sites, use HTTPS and set `COOKIE_SAME_SITE=none`. Keep `.env` private; it is excluded by `.gitignore`.

Public auth endpoints:

- `POST /api/auth/register` with `name`, `email`, `mobile` and `password`.
- `POST /api/auth/login` with `email` and `password`.
- `POST /api/auth/logout` clears the session cookie.
- `GET /api/auth/me` returns the authenticated user's safe profile.
- `GET /api/auth/admin` and `GET /api/auth/staff` require the matching database role.

Passwords must be at least 12 characters and no more than bcrypt's 72-byte input limit. The API validates Indian mobile numbers and stores them in normalized `+91` format. Role values are `CUSTOMER`, `ADMIN` and `STAFF`; the public API cannot assign Admin or Staff.

From the repository root, generate Prisma Client and apply all pending migrations:

```powershell
npm.cmd run db:generate
npm.cmd run db:migrate
npm.cmd run db:seed
```

Prisma Client generation does not require the database to be running. Migration and seeding do. Seeding is safe to rerun and updates the three starter Ayodhya packages by slug.

## Travel package API

- `GET /api/destinations` lists active destinations.
- `GET /api/packages` lists published packages. Optional filters: `destination` (destination slug), `minPrice`, `maxPrice`, `minDuration` and `maxDuration` (days).
- `GET /api/packages/:slug` returns package detail, ordered itinerary, included and excluded services, and per-person pricing.
- `GET /api/admin/packages`, `POST /api/admin/packages`, `PUT /api/admin/packages/:id` and `DELETE /api/admin/packages/:id` are restricted to signed-in Admin users.

Package create/update payloads include a destination ID, slug, title, summary, description, duration in days/nights, INR price per person, image URL or local path, included/excluded service arrays, publish status and one itinerary entry per day. Itinerary entries contain `dayNumber`, `title`, `description` and an `activities` array. Updates replace the package itinerary atomically.

## Booking API

- `POST /api/bookings` creates a confirmed booking for the authenticated Customer. Send an `Idempotency-Key` UUID header so retries return the original booking instead of duplicating it.
- `GET /api/bookings` returns the signed-in customer's booking history.
- `GET /api/bookings/:reference` returns a booking only to its owner.
- `GET /api/admin/bookings` lets Admins review bookings; `PATCH /api/admin/bookings/:reference/status` moves trips through allowed booking-status transitions. It never changes payment status.

The server validates that the travel date is a real, non-past calendar date in India, validates every traveller, and calculates the total from the current package price. The booking stores price and package-title snapshots. New bookings have payment status `UNPAID`; the create API does not accept a payment status. Hotel and transfer options are stored as requests and any add-on charges must be confirmed separately before payment.

## Run the apps

Open two terminals at the repository root:

```powershell
npm.cmd run dev:backend
```

```powershell
npm.cmd run dev:frontend
```

Vite runs at <http://localhost:5173>; the API runs at <http://localhost:4000>.

## Build and security checks

Run the frontend production build from the repository root:

```powershell
npm.cmd run build:frontend
```

Check frontend dependencies for known advisories:

```powershell
cd frontend
npm.cmd audit
cd ..\backend
```

Check backend dependencies:

```powershell
npm.cmd audit
```

Run backend auth checks (they use a mock Prisma client and do not need MySQL):

```powershell
npm.cmd test
```

## GitHub workflow

The `origin` remote points to `https://github.com/Veer2026/ghumo-India.git`; `main` tracks `origin/main`. Update this README when project features or setup steps change, then commit and push each completed change to GitHub.
