import { test } from "node:test";
import assert from "node:assert/strict";
import {
  empty,
  cents,
  shift,
  totals,
  monthly,
  between,
  status,
  schema,
  insights,
  sum,
} from "../packages/shared/index.js";
const d = empty();
d.entries = [
  {
    id: "a",
    date: "2024-02-29",
    kind: "expense",
    amount: 1020,
    category: "c3",
    name: "Rent",
    note: "",
  },
  {
    id: "b",
    date: "2024-03-01",
    kind: "income",
    amount: 3000,
    category: "c0",
    name: "Pay",
    note: "",
  },
];
test("exact decimals and invalid precision", () => {
  assert.equal(cents("0.10") + cents("0.2"), 30);
  for (const n of ["0", "-1", "1.005", "1e4"]) assert.throws(() => cents(n));
});
test("calendar boundaries and deletion", () => {
  assert.equal(shift("2025-01", -1), "2024-12");
  assert.equal(monthly(d, "2024-02").length, 1);
  assert.equal(between(d.entries, "2024-03-01", "2024-03-01").length, 1);
  assert.equal(totals(d.entries.slice(1)).expense, 0);
  assert.equal(totals([]).rate, null);
});
test("net balance, rate and refunds", () => {
  const r = totals(d.entries);
  assert.equal(r.net, 1980);
  assert.equal(r.rate, 66);
  assert.equal(
    totals([
      ...d.entries,
      { ...d.entries[0], kind: "refund" },
      { ...d.entries[1], kind: "reversal" },
    ]).net,
    0,
  );
});
test("budget and goal math", () => {
  assert.equal(status(80, 100).level, "Near limit");
  assert.equal(status(110, 100).remaining, -10);
  assert.equal(status(sum([{ amount: 12 }, { amount: 13 }]), 50).percent, 50);
});
test("validation and referential integrity", () => {
  schema.parse(d);
  assert.throws(() =>
    schema.parse({ ...d, categories: d.categories.slice(1) }),
  );
  assert.throws(() =>
    schema.parse({
      ...d,
      goals: [
        {
          id: "z",
          name: "Bike",
          amount: 1,
          date: "2026-12-01",
          contributions: [{ amount: 2, date: "2026-01-01" }],
        },
      ],
    }),
  );
});
test("monthly comparisons and no invented insights", () => {
  assert.deepEqual(insights(d, "2025-01", String), []);
  assert.match(insights(d, "2024-03", String).join(" "), /1020 lower/);
});
test("recurring, unusual and budget suggestions use actual comparison data", () => {
  const book = empty();
  book.entries = [1, 2, 3, 4].map((i) => ({
    ...d.entries[0],
    id: "t" + i,
    date: "2026-0" + i + "-04",
  }));
  book.entries.push({
    ...d.entries[0],
    name: "New purchase",
    amount: 5000,
    date: "2026-04-05",
  });
  const result = insights(book, "2026-04", String).join(" ");
  assert.match(result, /Possible subscription/);
  assert.match(result, /twice/);
  assert.match(result, /1020 Housing/);
});
test("reject duplicate budgets and invalid dates", () => {
  const b = { id: "x", category: "c3", month: "2025-02", amount: 100 };
  assert.throws(() => schema.parse({ ...d, budgets: [b, { ...b, id: "y" }] }));
  assert.throws(() =>
    schema.parse({ ...d, entries: [{ ...d.entries[0], date: "2025-02-29" }] }),
  );
});

test("equal net spending accounts for refunds and reports no change", () => {
  const ledger = empty();
  const rent = d.entries[0];
  ledger.entries = [
    { ...rent, amount: 1000 },
    { ...rent, id: "march", date: "2024-03-01", amount: 1200 },
    { ...rent, id: "refund", date: "2024-03-02", kind: "refund", amount: 200 },
  ];
  assert.ok(insights(ledger, "2024-03", String).includes(
    "Net spending was unchanged from last month.",
  ));
});
