# Testing

Everything runs on a real PostgreSQL through the real migrations. Nothing in the database is mocked.

| Suite | Command | Tests |
|---|---|---|
| Backend: API and calculations | `npm --prefix backend test` | 113 |
| Frontend: helpers and components | `npm --prefix frontend test` | 22 |
| Browser, on the production build | `npm run test:e2e` | 22 |

All of them, together with linting, type checks and both production builds, passed on 26 December 2026 with Node.js 22 on Linux, PostgreSQL 16 and Chromium.

## What is covered

- **Authentication**: registration, sign-in, wrong passwords, refresh token rotation and reuse, sign-out, password reset links that work once, ending sessions, rate limits, CSRF checks.
- **Isolation**: every kind of record is requested, changed and linked as another user.
- **Transactions**: create, read, change, delete, search, filters, sorting, pages, totals, CSV and formula protection.
- **Calculations**: account balances, budget use and thresholds, goal progress and monthly amounts, report totals, savings rate, comparisons, average daily spending.
- **Double counting**: transfers and contributions never appear as income or spending.
- **Edge cases**: negative, zero and too precise amounts; impossible and future dates; duplicate schedules; monthly schedules on the 31st; categories deleted while in use; requests without a session; accounts and months without records.
- **API contract**: every route is in the OpenAPI document.
- **In the browser**: registration to deletion of an account, transactions, budgets with alerts, transfers, goals, schedules, categories, downloads, settings, the 404 page, a form filled in with the keyboard alone, focus returning after a dialog. Any error in the browser console fails a test.
- **Layouts**: all pages at 360, 820 and 1280 pixels, with long names and very large amounts, must not scroll sideways.

## What is not covered

- Safari, Firefox and real phones. Phone sizes were tested in Chromium.
- Sending email through a real SMTP server.
- A deployment on Vercel, Render, Railway or Neon.
- Load tests, and a check with a screen reader.
