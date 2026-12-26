# Mizan, a personal finance tracker

Mizan ("balance", or a pair of scales) shows where your money is, where it went and what you planned for it: income, expenses, accounts, monthly budgets, savings goals and reports.

![The dashboard with balance, income, expenses, spending by category and budgets](docs/screenshots/dashboard-light.webp)

| Dark mode | Phone |
|---|---|
| ![The dashboard in dark mode](docs/screenshots/dashboard-dark.webp) | <img src="docs/screenshots/phone.webp" alt="The dashboard on a phone" width="260"> |

All pictures show made-up sample data.

## Try it in one command

You need [Node.js](https://nodejs.org) 22.12 or newer. Nothing else: this brings its own PostgreSQL.

```bash
npm run demo
```

The first run installs packages and takes a few minutes. It then prints an address, a demo email and a password. Your changes stay in `.demo-data/`; delete that folder to start again.

## What it does

- **Dashboard**: total balance, income, expenses, savings, change against the period before, income and expenses by month, spending by category, cash flow, recent transactions, budget and goal progress, for any dates.
- **Transactions**: add, edit, delete, search, filter by date, category, account, amount, type and payment method, sort, notes, CSV export. Separate income and expense pages.
- **Recurring transactions**: daily to yearly schedules that record themselves on their due date, with pause and resume.
- **Budgets**: a monthly total with limits per category, a warning at 80%, an alert above 100%, earlier months, copy from the month before.
- **Savings goals**: targets, dates, contributions, withdrawals, the monthly amount needed, completion.
- **Accounts**: cash, bank, credit card, debit card and digital wallet, opening balances, history with a running balance, transfers.
- **Categories**: sensible defaults, plus your own with an icon and a color. Deleting one that is in use asks where its transactions should go.
- **Reports**: monthly, annual or any dates, with trends, category changes and budget performance, as PDF or CSV.
- **Notifications**: budget alerts, upcoming payments, reached goals, monthly summaries.
- **Settings**: profile and picture, password, signed-in devices, currency (USD, PKR, GBP, EUR, CAD, AED, INR), date format, time zone, theme, notification choices, full data export, account deletion.
- **Everywhere**: light and dark themes, phone to desktop layouts, keyboard use, loading, empty and error states.

### How it counts

| What happens | Income | Expense | Recorded as |
|---|:-:|:-:|---|
| Salary arrives | yes | | Transaction |
| You buy groceries | | yes | Transaction |
| You pay the card bill or take out cash | | | Transfer |
| You add money to a goal | | | Contribution |

Transfers and contributions live in their own tables, so no report can count them by accident. Balances are never stored: they are always worked out from the opening balance and the entries, so they cannot drift.

Contributions taken from an account lower that account's balance. The dashboard therefore shows savings as money *on top of* the balance.

## Technology

| Part | Built with |
|---|---|
| Frontend | React 19, Vite, TypeScript, Tailwind CSS 4, components in the shadcn/ui style on Radix, React Router, TanStack Query, Recharts, Framer Motion, React Hook Form, Zod, Lucide |
| Backend | Node.js 22, Express 5, TypeScript, Zod, JWT, bcrypt, Helmet, Pino, PDFKit |
| Database | PostgreSQL with Prisma ORM 7 and migrations |
| Tests | Vitest, Supertest, Testing Library, Playwright |

## Run it with Docker

```bash
npm run setup                      # writes .env with random secrets
docker compose up --build -d
docker compose run --rm seed       # optional: the demo user
```

Open <http://localhost:8080>. The demo password is `SEED_DEMO_PASSWORD` in `.env`. Stop it with `docker compose down`; add `-v` to delete the data as well.

Without Node.js, copy `.env.example` to `.env` and fill in the empty values instead of running `npm run setup`.

## Develop

```bash
npm run setup              # .env files with random secrets
npm run install:all
docker compose up -d db    # or your own PostgreSQL, see below
npm run db:deploy          # create the tables
npm run db:seed            # demo@mizan.example, password in backend/.env
npm run dev                # http://localhost:5173, API on port 4000
```

**With your own PostgreSQL**, create two databases (such as `mizan` and `mizan_test`) and change `DATABASE_URL` and `TEST_DATABASE_URL` in `backend/.env`.

| Command | What it does |
|---|---|
| `npm run dev` | API and web app, reloading on changes |
| `npm run lint`, `npm run typecheck` | Check both projects |
| `npm test` | Backend and frontend tests |
| `npm run test:e2e` | Browser tests on the production build |
| `npm run build` | Production builds |
| `npm run verify` | Lint, types, tests and builds |
| `npm --prefix backend run db:migrate` | Create a migration after changing the schema |
| `npm --prefix backend run openapi -- ../docs/openapi.json` | Write the API description again |

The tests need the test database. The browser tests also need a browser, once: `cd frontend && npx playwright install chromium-headless-shell`.

### Settings

`backend/.env.example` explains every variable. The ones that matter:

| Variable | Meaning |
|---|---|
| `DATABASE_URL` | PostgreSQL connection (required) |
| `DIRECT_URL` | Unpooled connection for migrations, for hosts such as Neon |
| `JWT_ACCESS_SECRET` | Signs access tokens, at least 32 characters (required) |
| `APP_URL` | Address of the web app. Must be `https://` in production, except on localhost |
| `TRUST_PROXY` | Number of proxies in front of the API, so rate limits see the real visitor |
| `SMTP_*`, `MAIL_FROM` | Email for password resets |
| `SHOW_RESET_LINK` | Shows the reset link on the page when no email is set up. Refused in production |
| `SEED_DEMO_PASSWORD` | Password for the demo user |

The frontend needs none. It calls `/api` on its own address.

## Project layout

```
backend/
  prisma/           schema, migrations, seed
  src/
    config/         environment, checked at start
    lib/            shared helpers: route definitions, money, dates, tokens, mail
    middleware/     sign-in check, CSRF, rate limits, errors
    modules/        one folder per feature: *.schema.ts, *.service.ts, *.controller.ts
    jobs/           recurring transactions, alerts and summaries
    docs/           OpenAPI generated from the route definitions
  tests/
frontend/
  src/
    components/     ui (basic), shared, layout, charts
    features/       one folder per page or area
    hooks/  lib/    data access, formatting, form rules
  e2e/              browser tests
docs/               deployment, testing, OpenAPI file
scripts/            demo, setup, dev
```

### Database

```mermaid
erDiagram
  USER ||--|| USER_SETTINGS : has
  USER ||--o{ SESSION : "signs in with"
  USER ||--o{ ACCOUNT : owns
  USER ||--o{ CATEGORY : owns
  USER ||--o{ NOTIFICATION : gets
  ACCOUNT ||--o{ TRANSACTION : holds
  CATEGORY ||--o{ TRANSACTION : sorts
  RECURRING_TRANSACTION |o--o{ TRANSACTION : records
  ACCOUNT ||--o{ ACCOUNT_TRANSFER : "from / to"
  USER ||--o{ BUDGET : plans
  BUDGET ||--o{ BUDGET_ITEM : limits
  CATEGORY ||--o{ BUDGET_ITEM : "limited by"
  USER ||--o{ SAVINGS_GOAL : "saves for"
  SAVINGS_GOAL ||--o{ SAVINGS_CONTRIBUTION : receives
  ACCOUNT |o--o{ SAVINGS_CONTRIBUTION : pays
```

- Amounts are `DECIMAL(14,2)`. The API sends them as text, so no digit is lost on the way.
- Foreign keys include the user (and for categories the type). Even a faulty query cannot link one person's transaction to another person's account.
- The database itself refuses amounts of zero or less, transfers to the same account, two budgets for one month and duplicate schedules.

## API

- Interactive documentation: `/api/docs` on a running server
- OpenAPI file: [`docs/openapi.json`](docs/openapi.json), or `/api/openapi.json`
- All endpoints start with `/api/v1`

| Area | Endpoints |
|---|---|
| Authentication | `POST /auth/register`, `/auth/login`, `/auth/refresh`, `/auth/logout`, `/auth/forgot-password`, `/auth/reset-password`; `GET`, `DELETE /auth/sessions` |
| Users | `GET`, `PATCH`, `DELETE /users/me`; `POST /users/me/password`; `/users/me/avatar`; `GET /users/me/export` |
| Settings | `GET`, `PATCH /settings` |
| Dashboard | `GET /dashboard` |
| Transactions | `/transactions`, `/transactions/{id}`, `GET /transactions/export` |
| Recurring | `/recurring`, `/recurring/{id}`, `PATCH /recurring/{id}/status` |
| Categories | `/categories`, `/categories/{id}` |
| Accounts, transfers | `/accounts`, `/accounts/{id}`, `/accounts/{id}/activity`; `/transfers`, `/transfers/{id}` |
| Budgets | `/budgets`, `/budgets/{id}`, `GET /budgets/month/{month}`, `POST /budgets/month/{month}/copy-previous` |
| Savings goals | `/goals`, `/goals/{id}`, `/goals/{id}/status`, `/goals/{id}/contributions` |
| Reports | `GET /reports/monthly`, `/reports/annual`, `/reports/custom`, `/reports/export` |
| Notifications | `GET /notifications`, `PATCH /notifications/{id}`, `POST /notifications/read-all` |

Requests that change something need the header `X-Requested-With: mizan`. Errors always look like this:

```json
{ "error": { "code": "VALIDATION_ERROR", "message": "Some of the information is not valid.", "details": [{ "path": "amount", "message": "The amount must be greater than zero" }] } }
```

## Security

- Passwords are hashed with bcrypt (cost 12). Sign-in answers the same way, in the same time, for unknown emails.
- Access tokens (JWT) last 15 minutes. Refresh tokens are random, stored only as hashes, replaced on every use, and end their session when an old one returns. Both are `HttpOnly`, `SameSite=Lax` cookies, and `Secure` over HTTPS. Page scripts never see them.
- Signing out or changing the password takes effect at once on every device it concerns.
- CSRF protection: SameSite cookies, a required custom header and an origin check.
- Every query is limited to the signed-in user. `tests/isolation.test.ts` tries each kind of record as another user.
- Zod checks every request. Answers contain only documented fields. SQL is always parameterized.
- Rate limits on sign-in, registration, password reset and the whole API. Helmet headers and a content security policy without inline scripts.
- CSV exports neutralize spreadsheet formulas. Pictures are checked by their content, not their name.
- No secret is in the code. The server refuses to start with a missing or short secret.

## Deploy

[docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) covers Vercel (frontend), Render or Railway (API) and Neon (PostgreSQL), as well as a single server with Docker.

## Tests

[docs/TESTING.md](docs/TESTING.md) lists what is tested, the latest results and what is not covered.

## Limitations

- One currency per person. Changing it changes the symbol only; amounts are not converted.
- PDF reports use a font for Latin scripts. Names in other scripts, such as Urdu or Arabic, print as "?" there. The app and CSV files show them correctly.
- Rate limits are counted in the memory of each API process. Running several needs a shared store such as Redis.
- Email addresses are not verified after registration.
- There is no bank connection and no import of statements.

## License

[MIT](LICENSE)
