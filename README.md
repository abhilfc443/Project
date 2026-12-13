# FinSight

A personal finance workspace built with React, TypeScript and an integer-based ledger. Explore income, expense patterns and savings without connecting a bank account.

[Open the private app](https://finsight-443.resolutepumpkin8.chatgpt.site) · [Download source ZIP](https://codeload.github.com/abhilfc443/Project/zip/refs/heads/main)

## Product tour

Choose **Explore demo** to load six months of labeled sample data in memory. Open **Transactions** to filter or import entries. Under **Budgets**, compare a category limit with last month. Add a savings goal and record a contribution. **Analytics** provides date filters, category totals, interactive cash-flow bars, a printable statement and explainable spending signals. Exit the demo to discard its changes.

The hosted edition is private. It uses ChatGPT identity and an account-scoped R2 object with version checks. The alternate Express edition supports email registration, scrypt password hashing, a signed session cookie and MongoDB. These editions have independent storage and identities.

### Planner

Review possible recurring charges, add monthly bills, check due dates and mark expenses as recorded. FinSight never initiates payments. Adjust the spending slider to see how a change would affect three months of cash flow at the prior three months’ average income. The estimate needs recorded activity in each of those months.

### Files

Download a CSV template, preview imported rows and review potential duplicates before committing. Download a full JSON backup to keep goals, schedules, categories, budgets and notes together. Backups are unencrypted financial records. Keep them private and outside this repository. Restoring requires explicit confirmation and replaces the current workspace.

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

| Directory | Responsibility |
| --- | --- |
| apps/web | React Router navigation, React Hook Form, Radix dialogs, Tailwind, custom charts and CSV |
| apps/api | Express server, Mongoose store, security middleware, Worker adapter |
| packages/shared | Money parsing, validated records, summaries and insight rules |
| tests | Node tests, Supertest and production bundle workflows in jsdom |

## Development

Node 24 with npm. From the repository root, run `npm ci` and `npm run verify` for type checks, lint, tests, builds and UI workflows. For standalone development, provide MONGODB_URI and a random JWT_SECRET of at least 40 characters to the API process. WEB_ORIGIN defaults to http://localhost:5173 and PORT defaults to 3030. Start `npm run api` and `npm run dev` in separate processes. The Vite proxy keeps API calls same-origin. The demo does not need MongoDB. Never commit credentials.

[API and data model](docs/architecture.md) · [Verification and interview guide](docs/portfolio.md)
