# Ghumo India

Travel booking platform for thoughtfully planned journeys across India. The project keeps the React frontend and Express API in separate folders.

## Current project status

- **Frontend:** React, Vite, Tailwind CSS, React Router and Axios are configured. The responsive homepage includes Ayodhya trip search, sample packages, future destinations, service details, sample testimonials, FAQs and contact links.
- **Sample content:** Homepage package, destination and testimonial examples are kept in `frontend/src/data/sampleHomeData.js`. The Ayodhya packages are enquiry examples; prices and reviews are illustrative. Varanasi, Jaipur and Kerala are marked as coming soon. Replace sample content with API data when those endpoints are implemented.
- **Backend:** Express API starter with `GET /api/health` at `http://localhost:4000/api/health`.
- **Database:** Prisma is configured for MySQL. The initial schema currently contains the `User` model and customer/admin/staff role enum. A reachable MySQL server and local environment settings are needed to create/apply a migration.
- **Not implemented yet:** Authentication, booking/payment flows, administration, and the remaining API/database models are planned follow-up work. No payment success is simulated.

## Requirements

- Node.js 20 or newer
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

Set `DATABASE_URL` to your MySQL connection and replace `JWT_SECRET` with a long, random value. Keep `.env` private; it is excluded by `.gitignore`.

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

Check frontend dependencies for known advisories from `frontend`:

```powershell
npm.cmd audit
```

## GitHub workflow

Update this README when project features or setup steps change. Commit completed work and push it to the configured GitHub remote. This workspace did not have a Git repository or remote before initial setup; the GitHub URL is still needed to configure the remote and push.
