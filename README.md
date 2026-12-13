# ![FinSight · Personal finance](.github/finsight.svg)

[**All projects**](https://github.com/abhilfc443/Projects/blob/main/PORTFOLIO.md)  /  **FinSight** · [RoleLens](https://github.com/abhilfc443/Projects) · [CampusConnect](https://github.com/abhilfc443/CampusConnect)

**FinSight** tracks spending, bills and savings goals without connecting a bank account. Use the planner to see how a spending change would affect three months of cash flow.

[Quick start](#quick-start) · [Product tour](#product-tour) · [Architecture](#architecture) · [Download ZIP](https://codeload.github.com/abhilfc443/Project/zip/refs/heads/main)

## Quick start

Use Node.js 24 and npm. Run these commands from the repository root.

```sh
npm ci
npm run dev
```

Open the local URL that Vite prints and choose **Explore demo**. Six months of sample data load in memory. The demo runs without a database or an account. Exiting discards your edits.

**Try it** — Open **Planner**, adjust spending, then check how the three-month estimate changes. The calculation uses average income from the previous three months and requires activity in each month.

## Product tour

| Workspace | What you can do |
| --- | --- |
| Transactions | Filter entries, record a refund and review suggested categories. |
| Budgets and goals | Compare monthly limits with spending and record contributions toward a goal. Contributions earmark money without changing the ledger balance. |
| Analytics | Filter by date, inspect category totals and cash flow, trace spending alerts to the underlying numbers and print a statement. |
| Planner | Review recurring charges, schedule bills and mark expenses as recorded. FinSight never initiates payments. |
| Files | Download a CSV template, preview rows and check duplicates before import. Export or restore a full JSON backup. |

**Keep backups private.** JSON files contain unencrypted financial records, including notes and schedules. Keep them outside this repository. Restoring a backup requires confirmation and replaces the current workspace.

## Architecture

```mermaid
flowchart LR
  UI[React + Vite] --> Q[TanStack Query]
  Q -->|Hosted| W[Sites Worker]
  Q -->|Standalone| E[Express]
  W --> R[(Private R2 ledger)]
  E --> M[(MongoDB user document)]
  S[Shared Zod and finance rules] --> UI
  S --> W
  S --> E
```

| Source | Responsibility |
| --- | --- |
| [Web app](apps/web/src) | React Router, React Hook Form, Radix dialogs, Tailwind CSS, charts and CSV import |
| [API](apps/api/src) | Express, Mongoose, authentication, security middleware and the hosted Worker |
| [Shared rules](packages/shared) | Integer amounts in minor currency units, record validation, summaries and planning calculations |
| [Tests](tests) | Finance rules, API requests with Supertest and browser workflows in jsdom |

The [private hosted workspace](https://finsight-443.resolutepumpkin8.chatgpt.site) uses ChatGPT identity and a versioned R2 object per account. The standalone Express server uses email registration, scrypt password hashing, a signed session cookie and MongoDB. Each edition has its own users and data.

## Standalone server

Set `MONGODB_URI` and a randomly generated `JWT_SECRET` of at least 40 characters in the API process environment. Keep credentials out of Git. The defaults are `WEB_ORIGIN=http://localhost:5173` and `PORT=3030`.

Run `npm run api` alongside `npm run dev` in separate terminals. Vite proxies API calls to the server.

## Verification

Run `npm run verify` for type checks, linting, tests, production builds and interface workflows.

[API and data model](docs/architecture.md) · [Walkthrough and engineering notes](docs/portfolio.md)
