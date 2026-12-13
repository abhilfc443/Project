import { test } from "node:test";
import assert from "node:assert/strict";
import { empty, schema, type Entry } from "../packages/shared/index.js";
import {
  autoCategory,
  dueDate,
  paid,
  carry,
  forecast,
  candidates,
} from "../packages/shared/planning.js";
import { backup, restore, parseCsv } from "../apps/web/src/ledgerFiles.js";
const month = "2025-04";
const history = () =>
  [1, 2, 3].map((i): Entry => ({
    kind: "expense",
    date: "2025-0" + i + "-15",
    name: "Music",
    amount: 1299,
    category: "c9",
    note: "",
    id: "e" + i,
  }));
test("recurring detection needs three months and supports dismissal by tracking", () => {
  const d = empty();
  d.entries = history();
  assert.equal(candidates(d, "2025-03").length, 1);
  assert.equal(candidates(d, "2025-02").length, 0);
  const bill = {
    name: "Music",
    amount: 1299,
    category: "c9",
    start: "2025-01-31",
    id: "b",
    paused: false,
  };
  d.bills.push(bill);
  assert.equal(candidates(d, "2025-03").length, 0);
  assert.equal(paid(d, bill, "2025-03")?.id, "e3");
  assert.equal(paid(d, bill, month), undefined);
  assert.equal(dueDate(bill.start, "2024-02"), "2024-02-29");
  assert.equal(dueDate(bill.start, "2025-02"), "2025-02-28");
  assert.equal(dueDate(bill.start, "2025-03"), "2025-03-31");
});
test("linked expenses and schedule categories remain consistent", () => {
  const d = empty();
  d.entries = [{ ...history()[0], billId: "bill" }];
  assert.throws(() => schema.parse(d));
  d.bills.push({
    id: "bill",
    category: "c9",
    name: "Music",
    amount: 1299,
    start: "2025-01-01",
    paused: false,
  });
  schema.parse(d);
  d.entries.push({ ...d.entries[0], id: "another" });
  assert.throws(() => schema.parse(d));
});
test("forecast excludes incomplete periods and applies scenarios once", () => {
  const d = empty();
  d.entries = history();
  assert.equal(forecast(d, "2025-03", 0), null);
  assert.deepEqual(forecast(d, month, -99), {
    income: 0,
    expense: 1299,
    net: -1200,
    quarter: -3600,
  });
});
test("copy only absent category budgets across year boundaries", () => {
  const d = empty();
  d.budgets = [{ id: "a", month: "2024-12", category: "c4", amount: 1500 }];
  const copy = carry(d, "2025-01");
  assert.equal(copy[0].amount, 1500);
  assert.notEqual(copy[0].id, "a");
  d.budgets.push(...copy);
  assert.deepEqual(carry(d, "2025-01"), []);
});
const header = "date,kind,description,category,amount,note,currency\n";
test("CSV respects decimals, escaped commas, duplicate review and case", () => {
  const d = empty();
  d.entries = history();
  const parsed = parseCsv(
    header +
      '2025-01-15,expense,music,subscriptions,12.99,,INR\n2025-02-01,expense,Uber,,140.56,"trip, local",INR\n2025-02-01,expense,Uber,,140.56,"trip, local",INR',
    d,
  );
  assert.equal(parsed.duplicates.length, 2);
  assert.equal(parsed.fresh[0].amount, 14056);
  assert.equal(parsed.fresh[0].category, "c6");
  assert.equal(parsed.fresh[0].note, "trip, local");
  assert.equal(d.entries.length, 3);
});
test("reject malformed or foreign currency files without partial writes", () => {
  for (const row of [
    "2025-02-31,expense,Uber,,12,,INR",
    "2025-02-01,expense,Uber,,12,,USD",
    "missing",
    "2025-02-01,expense,Uber,,-12,,INR",
  ])
    assert.throws(() => parseCsv(header + row, empty()));
});
test("restore full backup, migrate old ledgers, reject invalid backups", () => {
  const d = empty();
  d.entries = history();
  assert.deepEqual(restore(backup(d)), d);
  assert.deepEqual(schema.parse({ ...d, bills: undefined }).bills, []);
  assert.throws(() => restore("{}"));
  assert.throws(() => restore(backup({ ...d, categories: [] })));
});
test("only use unambiguous previous categorization", () => {
  const d = empty();
  d.entries = history();
  assert.equal(autoCategory(d, " Music ", "expense"), "c9");
  d.entries[0].category = "c6";
  assert.equal(autoCategory(d, "Music", "expense"), "");
  assert.equal(autoCategory(d, "Uber", "income"), "");
});
