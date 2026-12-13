# Data model and API

```mermaid
erDiagram
 USER ||--|| LEDGER : owns
 LEDGER ||--|{ CATEGORY : contains
 LEDGER ||--o{ TRANSACTION : records
 CATEGORY ||--o{ TRANSACTION : classifies
 CATEGORY ||--o{ BUDGET : limits
 LEDGER ||--o{ BILL : schedules
 BILL o|--o{ TRANSACTION : links
 LEDGER ||--o{ GOAL : tracks
 GOAL ||--o{ CONTRIBUTION : receives
```

Each user owns one bounded aggregate. MongoDB indexes email uniquely and looks up by the authenticated user ID. Embedded Mongoose records carry timestamps. The hosted Worker uses the identity supplied by the private Sites gateway. Never deploy this adapter behind a proxy that accepts caller-supplied identity headers. The browser never selects an owner. Derived insights are recomputed after edits or deletions, avoiding stale advice.

The aggregate keeps imports and category checks atomic. There is a tradeoff in request size. The supported ledger has at most 5,000 transactions, 120 categories, 1,000 budgets, 100 goals and 500 contributions per goal. Request size limits can bind first. All edits submit a version. MongoDB matches the previous version and increments it. R2 uses conditional writes. On conflict, reload and reapply the change. Larger workloads should use indexed per-user collections and server-side pagination.

## Endpoints

| Method and path | Contract |
| --- | --- |
| GET /api/v1/health | Service mode and liveness |
| POST /api/v1/auth/register | Express only. Name, email and password. Returns 201 and a session cookie |
| POST /api/v1/auth/login | Express only. Email and password. Returns a two-hour HttpOnly cookie |
| POST /api/v1/auth/logout | Express only. JSON body. Clears cookie |
| GET /api/v1/ledger | Authenticated snapshot with data and version |
| PUT /api/v1/ledger | JSON snapshot with the last received version. Returns updated data and version |

Validation failures use 400, authentication 401, rejected origins 403, conflicts 409 and oversized requests 413. The Express adapter also rate limits authentication. Use HTTPS in deployment.

## Financial semantics

Amounts are positive integer minor units. Direction is encoded by transaction kind. Net income subtracts income reversals. Net expenses subtract refunds. Ledger balance includes all recorded entries. Monthly net savings use only that month. A nonpositive income produces an undefined savings rate. Goal contributions are earmarks and never enter cash flow. Refunds are recognized on the recorded refund date. The category ring shows positive net spending only. Bars show magnitudes with signed values on selection.

Dates are ISO calendar strings and ranges are inclusive. The UI chooses the local calendar month. Currency starts in INR and can be changed before financial records exist. There is no FX conversion. CSV imports validate the whole batch and exclude possible duplicates by default using date, type, amount, description, category and note. Export escapes spreadsheet formulas.

A possible subscription requires the same expense name and category with prices within 10% of the selected charge for two prior months. A high charge exceeds twice the prior three-month category transaction average with at least three observations. Budget suggestions use the mean of three positive monthly totals. Alerts start at 80%. These comparisons are descriptive and do not predict returns.


## Planning and portability

The schema defaults missing bill lists to an empty array for earlier ledgers. A bill is a monthly reminder with a first due date. Day 31 clamps to the last day of shorter months. Changes apply across the calendar. Removing a schedule detaches linked expenses without deleting them. Only one explicit expense per bill and month is allowed. Matching unlinked expenses are recognized by name, category and amount. Review possible matches before recording expenses.

The dashboard reservation view subtracts all goal contributions and outstanding bills in the selected month from the all-time ledger balance. It is a planning figure. The outlook uses the prior three complete calendar months, averages net income and spending separately in minor units, and rounds once per monthly component. It leaves the current month out and avoids adding recurring expenses twice.

CSV files are limited to 2 MB. Use JSON backups for lossless transfer. A valid backup contains the finsight-v1 format marker and a ledger matching the shared Zod schema. Restoring uses the regular authenticated version-checked update.
