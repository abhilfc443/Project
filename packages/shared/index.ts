import { z } from "zod";
export const currencies = ["INR", "USD", "GBP", "EUR", "AUD", "CAD"] as const;
export const amount = z.number().int().positive().max(100_000_000_000);
export function cents(input: string) {
  const text = input.trim();
  if (!/^\d{1,10}(\.\d{1,2})?$/.test(text))
    throw Error("Enter a positive amount with up to two decimal places.");
  const [whole, part = ""] = text.split(".");
  const value = Number(whole) * 100 + Number(part.padEnd(2, "0"));
  if (!amount.safeParse(value).success)
    throw Error("Amount must be greater than zero and at most one billion.");
  return value;
}
const id = z.string().regex(/^[a-zA-Z0-9_-]{1,64}$/);
const base = z.object({ id, name: z.string().trim().min(1).max(90) });
const side = z.enum(["income", "expense"]);
export const category = base.extend({ side });
export const bill = base.extend({
  amount,
  category: id,
  start: z.iso.date(),
  paused: z.boolean(),
});
export type Bill = z.infer<typeof bill>;
export const transaction = base.extend({
  date: z.iso.date(),
  category: id,
  amount,
  kind: z.enum(["income", "expense", "refund", "reversal"]),
  note: z.string().max(350),
  billId: id.optional(),
});
export const budget = z.object({
  id,
  category: id,
  month: z.string().regex(/^\d{4}-(0[1-9]|1[012])$/),
  amount,
});
export const goal = base.extend({
  date: z.iso.date(),
  amount,
  contributions: z.array(z.object({ amount, date: z.iso.date() })).max(500),
});
export const sum = (xs: { amount: number }[]) =>
  xs.reduce((v, x) => v + x.amount, 0);
export const schema = z
  .object({
    name: z.string().trim().min(1).max(60),
    currency: z.enum(currencies),
    categories: z.array(category).min(1).max(120),
    entries: z.array(transaction).max(5000),
    budgets: z.array(budget).max(1000),
    goals: z.array(goal).max(100),
    bills: z.array(bill).max(250).default([]),
  })
  .superRefine((d, ctx) => {
    const error = (message: string) =>
      ctx.addIssue({ code: "custom", message });
    const unique = (keys: string[]) => new Set(keys).size === keys.length;
    if (
      !unique(
        [
          ...d.categories,
          ...d.entries,
          ...d.budgets,
          ...d.goals,
          ...d.bills,
        ].map((x) => x.id),
      )
    )
      error("Duplicate record identifier.");
    if (!unique(d.categories.map((c) => c.side + c.name.toLowerCase())))
      error("Category already exists.");
    if (!unique(d.budgets.map((b) => b.month + b.category)))
      error("A budget already exists for this category and month.");
    const cats = new Map(d.categories.map((c) => [c.id, c.side]));
    if (
      d.entries.some((e) => cats.get(e.category) !== sideOf(e.kind)) ||
      d.budgets.some((b) => cats.get(b.category) !== "expense")
    )
      error("Keep categories referenced by transactions and budgets.");
    if (d.bills.some((b) => cats.get(b.category) !== "expense"))
      error("A tracked bill still uses this category.");
    if (
      !unique(
        d.bills.map((b) =>
          JSON.stringify([b.name.toLowerCase().trim(), b.category, b.amount]),
        ),
      )
    )
      error("An identical monthly bill is already tracked.");
    const linked = d.entries.filter((e) => e.billId);
    if (
      linked.some(
        (e) => e.kind !== "expense" || !d.bills.some((b) => b.id === e.billId),
      ) ||
      !unique(linked.map((e) => e.billId + ":" + e.date.slice(0, 7)))
    )
      error("Only one expense per tracked bill per month is allowed.");
    if (d.goals.some((g) => sum(g.contributions) > g.amount))
      error("Contributions cannot exceed the goal target.");
  });
export type Ledger = z.infer<typeof schema>;
export type Entry = z.infer<typeof transaction>;
export type Goal = z.infer<typeof goal>;
export type Budget = z.infer<typeof budget>;
export type Category = z.infer<typeof category>;
export const sideOf = (kind: Entry["kind"]) =>
  kind === "income" || kind === "reversal" ? "income" : "expense";
export function empty(name = "My workspace"): Ledger {
  return {
    name,
    currency: "INR",
    categories: [
      "Salary",
      "Freelance",
      "Other income",
      "Housing",
      "Groceries",
      "Dining",
      "Transport",
      "Shopping",
      "Health",
      "Subscriptions",
      "Travel",
      "Utilities",
      "Other",
    ].map((name, i) => ({
      name,
      id: "c" + i,
      side: i < 3 ? "income" : "expense",
    })),
    entries: [],
    budgets: [],
    goals: [],
    bills: [],
  };
}
export function shift(month: string, n: number) {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7);
}
export const between = (entries: Entry[], from: string, to: string) =>
  entries.filter((e) => e.date >= from && e.date <= to);
export const monthly = (d: Ledger, m: string) =>
  d.entries.filter((e) => e.date.startsWith(m));
export const signed = (e: Entry) =>
  e.kind === "income" || e.kind === "refund" ? e.amount : -e.amount;
export function totals(rows: Entry[]) {
  let income = 0,
    expense = 0;
  const categories = new Map<string, number>();
  for (const e of rows) {
    if (sideOf(e.kind) === "income") income += signed(e);
    else {
      expense -= signed(e);
      categories.set(e.category, (categories.get(e.category) || 0) - signed(e));
    }
  }
  return {
    income,
    expense,
    net: income - expense,
    rate: income > 0 ? ((income - expense) / income) * 100 : null,
    categories,
  };
}
export function status(spent: number, limit: number) {
  return {
    remaining: limit - spent,
    percent: (spent / limit) * 100,
    level:
      spent > limit
        ? "Over limit"
        : spent === limit
          ? "At limit"
          : spent >= limit * 0.8
            ? "Near limit"
            : "On track",
  };
}
export function insights(d: Ledger, m: string, money: (n: number) => string) {
  const rows = monthly(d, m),
    a = totals(rows),
    prev = monthly(d, shift(m, -1)),
    b = totals(prev);
  if (!rows.length) return [];
  const notes = [
    a.net >= 0
      ? "Income exceeded or matched expenses by " + money(a.net) + "."
      : "Expenses exceeded income by " + money(-a.net) + ".",
  ];
  if (prev.length && a.expense === b.expense)
    notes.push("Net spending was unchanged from last month.");
  else if (prev.length)
    notes.push(
      "Net spending was " +
        money(Math.abs(a.expense - b.expense)) +
        (a.expense >= b.expense ? " higher" : " lower") +
        " than last month.",
    );
  const top = [...a.categories].sort((x, y) => y[1] - x[1])[0];
  if (top && top[1] > 0)
    notes.push(
      d.categories.find((c) => c.id === top[0])!.name +
        " was the largest expense at " +
        money(top[1]) +
        ".",
    );
  const prior = [1, 2, 3].map((n) => monthly(d, shift(m, -n)));
  const unique = new Set<string>();
  for (const e of rows.filter((x) => x.kind === "expense")) {
    const label = e.name.toLowerCase();
    if (
      !unique.has(label) &&
      prior
        .slice(0, 2)
        .every((p) =>
          p.some(
            (t) =>
              t.kind === "expense" &&
              t.category === e.category &&
              t.name.toLowerCase() === label &&
              Math.abs(t.amount - e.amount) <= e.amount * 0.1,
          ),
        )
    ) {
      notes.push(
        "Possible subscription · " +
          e.name +
          " appeared in three consecutive months within 10% of " +
          money(e.amount) +
          ".",
      );
      unique.add(label);
    }
    const past = prior
      .flat()
      .filter((t) => t.kind === "expense" && t.category === e.category);
    if (past.length >= 3 && e.amount > (2 * sum(past)) / past.length)
      notes.push(
        e.name +
          " was over twice the average transaction in its category over the prior three months.",
      );
  }
  for (const c of d.categories.filter((c) => c.side === "expense")) {
    const values = prior.map((p) => totals(p).categories.get(c.id) || 0);
    const limit = d.budgets.find((x) => x.category === c.id && x.month === m);
    if (limit) {
      const s = status(a.categories.get(c.id) || 0, limit.amount);
      if (s.percent >= 80)
        notes.push(
          c.name +
            " · " +
            s.level +
            " at " +
            Math.round(s.percent) +
            "% of budget.",
        );
    } else if (values.every((x) => x > 0))
      notes.push(
        "Consider a " +
          money(Math.round(values.reduce((a, b) => a + b, 0) / 3)) +
          " " +
          c.name +
          " budget based on the prior three months’ average.",
      );
  }
  return notes;
}
export const write = z.object({ version: z.string().max(128), data: schema });
