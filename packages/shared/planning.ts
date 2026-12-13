import {
  shift,
  monthly,
  totals,
  sideOf,
  type Ledger,
  type Entry,
  type Bill,
} from "./index.js";
const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");
export function autoCategory(d: Ledger, name: string, kind: Entry["kind"]) {
  const key = norm(name);
  if (!key) return "";
  const previous = d.entries.filter(
    (e) => sideOf(e.kind) === sideOf(kind) && norm(e.name) === key,
  );
  const known = new Set(previous.map((x) => x.category));
  if (known.size) return known.size === 1 ? previous[0].category : "";
  const rules: [RegExp, string][] = [
    [/\b(salary|payroll)\b/, "Salary"],
    [/\b(freelance|consulting)\b/, "Freelance"],
    [/\b(rent|mortgage)\b/, "Housing"],
    [/\b(uber|metro|ola|taxi|bus|petrol|cab)\b/, "Transport"],
    [/\b(zomato|swiggy|dinner|coffee|restaurant|lunch)\b/, "Dining"],
    [/\b(netflix|spotify|disney|youtube premium)\b/, "Subscriptions"],
    [/\b(supermarket|groceries|bigbasket|grocery)\b/, "Groceries"],
    [/\b(electricity|internet|water bill|broadband)\b/, "Utilities"],
    [/\b(pharmacy|hospital|clinic|doctor)\b/, "Health"],
  ];
  const category = rules.find(([test]) => test.test(key))?.[1];
  return (
    d.categories.find((c) => c.side === sideOf(kind) && c.name === category)
      ?.id || ""
  );
}
export function dueDate(start: string, month: string) {
  const end = new Date(
    Date.parse(shift(month, 1) + "-01") - 86400000,
  ).getUTCDate();
  return (
    month +
    "-" +
    String(Math.min(end, Number(start.slice(-2)))).padStart(2, "0")
  );
}
export function paid(d: Ledger, b: Bill, m: string) {
  const rows = monthly(d, m);
  return (
    rows.find((e) => e.billId === b.id) ||
    rows.find(
      (e) =>
        !e.billId &&
        e.kind === "expense" &&
        norm(e.name) === norm(b.name) &&
        e.amount === b.amount &&
        b.category === e.category,
    )
  );
}
export function candidates(d: Ledger, m: string) {
  const names = new Set(d.bills.map((b) => norm(b.name)));
  const found: Entry[] = [];
  for (const e of monthly(d, m)) {
    if (e.kind !== "expense" || names.has(norm(e.name))) continue;
    if (
      [1, 2].every((i) =>
        monthly(d, shift(m, -i)).some(
          (p) =>
            p.kind === "expense" &&
            norm(p.name) === norm(e.name) &&
            p.category === e.category &&
            Math.abs(p.amount - e.amount) * 10 <= e.amount,
        ),
      )
    ) {
      names.add(norm(e.name));
      found.push(e);
    }
  }
  return found;
}
export function forecast(d: Ledger, current: string, adjustment: number) {
  const past = [3, 2, 1].map((n) => monthly(d, shift(current, -n)));
  if (past.some((rows) => !rows.length)) return null;
  const history = totals(past.flat());
  const income = Math.round(history.income / 3),
    expense = Math.round(history.expense / 3);
  const net = income - expense - adjustment;
  return { income, expense, net, quarter: net * 3 };
}
export function carry(d: Ledger, m: string) {
  const existing = new Set(
    d.budgets.filter((b) => b.month === m).map((b) => b.category),
  );
  return d.budgets
    .filter((b) => b.month === shift(m, -1) && !existing.has(b.category))
    .map((b) => ({ ...b, id: crypto.randomUUID(), month: m }));
}
export function splitDuplicates(old: Entry[], rows: Entry[]) {
  const signature = (r: Entry) =>
    JSON.stringify([
      r.date,
      r.kind,
      r.amount,
      norm(r.name),
      r.category,
      norm(r.note),
    ]);
  const seen = new Set(old.map(signature));
  const fresh: Entry[] = [],
    duplicates: Entry[] = [];
  for (const r of rows) {
    const key = signature(r);
    (seen.has(key) ? duplicates : fresh).push(r);
    seen.add(key);
  }
  return { fresh, duplicates };
}
