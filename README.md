# Ghumo India

Travel booking platform for thoughtfully planned journeys across India. The project keeps the React frontend and Express API in separate folders.

## Current project status

- **Frontend:** React, Vite, Tailwind CSS, React Router and Axios are configured. The homepage and package catalogue read live package data from the API. Customers can filter packages, see itinerary and inclusions/exclusions, while protected Admin screens manage packages.
- **Bookings and payments:** Signed-in customers can book a package, pay through Razorpay Standard Checkout in test mode, retry verified failures, and view booking/payment history. Orders and payment attempts are persisted. Booking payment status becomes `PAID` only after server signature and captured-status verification or a valid captured-payment webhook.
- **Authentication:** Customer registration and login use bcrypt password hashes and JWTs in HTTP-only cookies. The frontend includes sign-in, registration and role-protected account routes.
- **Sample content:** The Ayodhya destination and three starter packages are inserted by the Prisma seed script. Future destination cards and homepage testimonials remain illustrative and are kept in `frontend/src/data/sampleHomeData.js`. Varanasi, Jaipur and Kerala are marked as coming soon.
- **Ayodhya imagery:** The homepage hero, Ayodhya destination card, package cards and authentication panels use the supplied local images in `frontend/public/images`.
- **Admin dashboard:** Admin-only dashboard reads verified revenue from captured Payment rows and provides searchable, filterable, paginated customer, destination, hotel, vehicle/driver, staff, booking, payment/refund and enquiry views. Admins can manage destinations, hotels, vehicles/drivers and staff access; package management is available at `/admin/packages`. Public contact enquiries are validated and rate limited.
- **Backend:** Express APIs include authentication, destination/package browsing, booking and payment processing, and Admin-only management APIs under `/api/admin`. Health check: `GET /api/health` at `http://localhost:4000/api/health`.
- **Database:** Prisma 7 is configured for MySQL through its MariaDB driver adapter. Migrations create users, destinations, packages, day-by-day itineraries, bookings, traveller records, payment attempts, hotels, vehicles, contact enquiries and refunds. Applying migrations and seed data requires a reachable MySQL server and local environment settings.
- **Authorization:** Public registration always creates a Customer. Admins can create and deactivate Staff accounts from the protected dashboard; public registration rejects role fields. Backend authorization middleware reads the user's current role and active state from MySQL.
- **Not implemented yet:** Reviews and other planned API/database models remain follow-up work. Staff assigned-booking and trip-status screens are not yet implemented. Refund records can be viewed when Razorpay refund webhooks sync them; refund initiation is not available. Live Razorpay payments are deliberately disabled; the server accepts only test-mode Razorpay keys.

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

## Razorpay test-mode configuration

The integration refuses live keys. In the Razorpay Dashboard, switch to **Test Mode** and create test API keys. Keep the key ID, key secret and webhook secret only in `backend/.env`:

```dotenv
RAZORPAY_MODE=test
RAZORPAY_KEY_ID=rzp_test_...
RAZORPAY_KEY_SECRET=your_test_key_secret
RAZORPAY_WEBHOOK_SECRET=your_test_webhook_secret
```

The key ID is the only Razorpay credential returned to the browser; the API secret and webhook secret are used only by Express. Never commit `.env` or place either secret in React variables.

Payment API endpoints:

- `POST /api/payments/orders` creates or reuses an order for the authenticated customer's confirmed booking.
- `POST /api/payments/verify` validates the Checkout signature using the server-stored order, fetches the payment from Razorpay, and marks a booking paid only if its amount/currency match and Razorpay reports it captured.
- `POST /api/payments/failure` fetches the payment server-side before recording a failed attempt; a new order can then be created for retry.
- `POST /api/payments/webhook` verifies `X-Razorpay-Signature` against the original raw request bytes and deduplicates events using `X-Razorpay-Event-Id`. Captured payment events update booking payment status; `refund.processed` and `refund.failed` events sync refund rows for the Admin dashboard.

Configure Razorpay Test Mode webhooks for `payment.authorized`, `payment.captured`, `payment.failed`, `refund.processed` and `refund.failed`, using `https://<your-public-test-host>/api/payments/webhook` and the same webhook secret as `RAZORPAY_WEBHOOK_SECRET`. Razorpay cannot deliver webhooks to a bare localhost URL, so exercise webhook delivery on a public test/staging host; the signature, callback and state handling also have automated local tests. The endpoint handles retries and out-of-order events without allowing a failure/authorization event to downgrade a captured payment.

### Complete test process before considering live payments

1. Apply database migrations and seed packages. Configure only Razorpay Test Mode keys in the private backend `.env`, then start both apps.
2. Register/sign in as a Customer, open an available package, create a booking and confirm its initial payment state is **Unpaid**.
3. Choose **Pay securely with Razorpay**. Confirm an order is created server-side for the booking total, then complete a test success payment in Checkout using Razorpay's current test instruments. Verify that the server callback and/or captured webhook updates the Payment row with order/payment IDs and sets the booking to **Paid** only after capture.
4. Repeat with Checkout's failure path. Confirm the payment attempt is **Failed**, the booking is not paid, and **Retry payment** creates a separate order/attempt. Close Checkout without paying and verify the booking remains unpaid/pending.
5. In the Test Mode dashboard, send test webhooks and verify signature acceptance. Re-send the same event ID (it must not process twice); change one byte or use a wrong secret (it must be rejected). Confirm `payment.authorized` alone does not mark paid and `payment.captured` does.
6. Test invalid Checkout signatures, wrong order IDs, amount/currency mismatch, cross-customer access, duplicate callbacks and concurrent order requests. Confirm none can mark a booking paid.
7. Review Razorpay's Test Mode payment records and Ghumo India's persisted Payment/Booking records. Then complete the application's automated frontend build, backend tests and a separate staging webhook run before any live-payment release.

Razorpay's docs specify server-created Orders, server-side Checkout signature checks and captured status verification. They also require validating webhook signatures against the raw request body and describe duplicate/out-of-order webhook delivery. See the [Standard Checkout integration guide](https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/integration-steps/), [Create an Order API](https://razorpay.com/docs/api/orders/create/) and [webhook validation guide](https://razorpay.com/docs/webhooks/validate-test/).

## Travel package API

The `/contact` page submits enquiries to `POST /api/enquiries`; submissions are validated and rate limited, and Admins can review them in the dashboard.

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

## Production deployment guide

### Prepare the database and backend

1. Create a production MySQL database and a least-privilege application user. Restrict database network access to the API host and enable TLS for remote database connections.
2. Configure backend environment variables through the deployment platform's secret manager. Set `NODE_ENV=production`, `PORT`, `DATABASE_URL`, `DATABASE_SSL=true`, a newly generated `JWT_SECRET`, and `FRONTEND_URL` to the exact public frontend origin (scheme and host, no path or trailing slash). Require TLS certificate validation in the migration connection URL (for example, `?sslaccept=strict`) and use a trusted CA; runtime MariaDB connections enable TLS when `DATABASE_SSL=true`. Keep `COOKIE_SAME_SITE=lax` when frontend/API are same-site. Set it to `none` only for a genuinely cross-site frontend/API pair served over HTTPS. Set `TRUST_PROXY_HOPS` to the exact number of trusted reverse proxies in front of Express; use `1` for one proxy. Never set this to a guess or trust arbitrary forwarded headers.
3. Set Razorpay test keys and `RAZORPAY_MODE=test` only while validating checkout. This repository intentionally refuses live Razorpay keys; do not collect live payments until the live-key guard, webhook configuration and end-to-end release checks have been separately reviewed.
4. Install the locked backend dependencies with `npm ci`, then run `npm run db:generate` and `npm run db:deploy`. Run `npm run db:seed` only if you want the sample Ayodhya destination/packages in that environment.
5. Start the API with `npm start` under a process manager/container. Terminate TLS at a managed reverse proxy, forward `/api` to Express, configure the health check at `/api/health`, and monitor application/database errors. Avoid logging passwords, cookies, payment secrets or full personal records.

### Build and serve the frontend

1. Install frontend dependencies with `npm ci` and run `npm run build`. Publish `frontend/dist` to static hosting with SPA fallback to `index.html` for paths such as `/admin` and `/packages/:slug`.
2. Keep API requests same-origin under `/api`, or configure the API CORS origin to exactly match the frontend origin and allow credentialed requests. The browser session cookie is HTTP-only and Secure in production.
3. Use HTTPS for both frontend and API, store secrets outside Git, enable database backups and restore checks, and test customer/admin flows in staging before release. This app has no SSR; page title and description are static HTML metadata.

Production migrations use `npm run db:deploy` (`prisma migrate deploy`); local development uses `npm run db:migrate` (`prisma migrate dev`).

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

Run frontend trip-search tests and all backend automated tests (they use mock clients and do not need MySQL or Razorpay credentials):

```powershell
npm.cmd run test:frontend
npm.cmd run test:backend
```

These tests do not replace an integration run against a disposable MySQL database or Razorpay Test Mode. The backend also sets `nosniff`, frame-denial and referrer-policy headers; configure equivalent security headers and an appropriate Content Security Policy on the frontend static host.

## GitHub workflow

The `origin` remote points to `https://github.com/Veer2026/ghumo-India.git`; `main` tracks `origin/main`. Update this README when project features or setup steps change, then commit and push each completed change to GitHub.
