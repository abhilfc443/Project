# FinSight delivery notes

The referenced Windows repository was unavailable to the cloud environment. This is an independent implementation in the previously empty Project repository. No Windows files, existing accounts or financial history were imported.

## What to demonstrate

1. Open the sample workspace. Check a month's income and expenses, then inspect its large categories.
2. Add an expense and issue a partial expense refund. Explain why the refund reduces spending.
3. Set a limit and watch the 80% alert. Compare months.
4. Add a goal contribution and show the unchanged ledger balance.
5. Filter the statement, print a report and discuss how a recurring charge is identified.

## Engineering discussion

- Why integer money? Parsing a decimal string directly into hundredths avoids accumulating binary floating-point errors.
- Why conditional writes? Two tabs editing the same snapshot must not silently replace one another.
- Why derive advice? The user can reproduce the numbers, and deleting a transaction invalidates the old explanation immediately.
- What remains? Real browser and device review, a live Atlas integration test, a backup and recovery drill, account recovery for the Express edition, and independent security review before broader use. The automated workflows use a simulated DOM and a test bucket.

## Resume wording

Built a TypeScript personal finance platform with validated CSV imports, versioned ledger persistence, interactive budget and cash-flow reports, and rule-based recurring expense detection. Tested financial edge cases, authorization and concurrent edits.
