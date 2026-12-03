# Ghumo India

Travel booking platform for thoughtfully planned journeys across India. The project keeps the React frontend and Express API in separate folders.

## Current project status

- **Frontend:** React, Vite, Tailwind CSS, React Router and Axios are configured. The responsive homepage includes Ayodhya trip search, sample packages, future destinations, service details, sample testimonials, FAQs and contact links.
- **Authentication:** Customer registration and login use bcrypt password hashes and JWTs in HTTP-only cookies. The frontend includes sign-in, registration and role-protected account routes.
- **Sample content:** Homepage package, destination and testimonial examples are kept in `frontend/src/data/sampleHomeData.js`. The Ayodhya packages are enquiry examples; prices and reviews are illustrative. Varanasi, Jaipur and Kerala are marked as coming soon. Replace sample content with API data when those endpoints are implemented.
- **Ayodhya imagery:** The homepage hero, Ayodhya destination card, package cards and authentication panels use the supplied local images in `frontend/public/images`.
- **Backend:** Express API starter with `GET /api/health` at `http://localhost:4000/api/health`.
- **Database:** Prisma 7 is configured for MySQL through its MariaDB driver adapter. The initial migration creates the `User` model with a unique email/mobile and customer/admin/staff role enum. Applying it requires a reachable MySQL server and local environment settings.
- **Authorization:** Public registration always creates a Customer. Admin and Staff roles must be assigned through trusted server-side provisioning; the public registration API rejects role fields. Backend authorization middleware reads the user's current role from MySQL.
- **Not implemented yet:** Booking/payment flows, administration tools, and the remaining API/database models are planned follow-up work. No payment success is simulated.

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

From the repository root, generate Prisma Client and create/apply the initial migration:

```powershell
npm.cmd run db:generate
npm.cmd run db:migrate
```

Prisma Client generation does not require the database to be running. Migration does.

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
