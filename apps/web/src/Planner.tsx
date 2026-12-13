import { useState } from "react";
import {
  CalendarClock,
  Plus,
  CheckCircle2,
  TrendingUp,
  TriangleAlert,
} from "lucide-react";
import {
  sum,
  monthly,
  totals,
  shift,
  type Bill,
  type Ledger,
} from "../../../packages/shared/index";
import {
  candidates,
  forecast,
  paid,
  dueDate,
  carry,
} from "../../../packages/shared/planning";
import { today, current, monthName, uid, type Context } from "./utils";
export function BudgetCopy({ c }: { c: Context }) {
  const copy = carry(c.d, c.m);
  const [error, set] = useState("");
  if (!copy.length) return null;
  return (
    <div>
      <button
        className="secondary"
        onClick={async () => {
          try {
            await c.save({ ...c.d, budgets: [...c.d.budgets, ...copy] });
          } catch (e) {
            set((e as Error).message);
          }
        }}
      >
        Copy {copy.length} missing limits from {monthName(shift(c.m, -1))}
      </button>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
export function Forecast({ c }: { c: Context }) {
  const [pct, set] = useState(0);
  const base = forecast(c.d, current, 0);
  const adjustment = Math.round((Math.max(0, base?.expense || 0) * pct) / 100);
  const f = forecast(c.d, current, adjustment);
  const { money } = c;
  return (
    <article className="forecast">
      <h2>
        <TrendingUp />
        Cash-flow outlook
      </h2>
      {f ? (
        <>
          <p>
            Based on your recorded monthly averages from{" "}
            {monthName(shift(current, -3))} through{" "}
            {monthName(shift(current, -1))}.
          </p>
          <div className="outlook">
            <div>
              <small>Average income</small>
              <h3>{money(f.income)}</h3>
            </div>
            <div>
              <small>Average expenses</small>
              <h3>{money(f.expense)}</h3>
            </div>
            <div>
              <small>Monthly scenario</small>
              <h3>{money(f.net)}</h3>
            </div>
            <div>
              <small>Three-month net</small>
              <h3>{money(f.quarter)}</h3>
            </div>
          </div>
          <label>
            Change monthly spending by {pct}% ({money(adjustment)})
            <input
              aria-label="Spending adjustment"
              type="range"
              min="-50"
              max="50"
              step="5"
              value={pct}
              onChange={(e) => set(+e.target.value)}
            />
          </label>
          <small>
            Scenario only. Income stays constant and expenses change by your
            selection. Incomplete records can skew averages. Bills already in
            your history are included.
          </small>
        </>
      ) : (
        <p>
          Record activity in each of the previous three calendar months to
          unlock a spending scenario. Missing months are never treated as zero.
        </p>
      )}
    </article>
  );
}
export function Planner({ c }: { c: Context }) {
  const { d, m, money } = c;
  const [error, set] = useState("");
  const upcoming = d.bills
    .filter((b) => !b.paused && b.start.slice(0, 7) <= m)
    .sort((a, b) => dueDate(a.start, m).localeCompare(dueDate(b.start, m)));
  const unpaid = upcoming.filter((b) => !paid(d, b, m));
  const review = candidates(d, m);
  const cash = totals(monthly(d, m));
  const overdue = unpaid.filter((b) => dueDate(b.start, m) < today());
  async function save(data: Ledger) {
    try {
      await c.save(data);
      set("");
    } catch (e) {
      set((e as Error).message);
    }
  }
  function record(b: Bill) {
    if (m > current || paid(d, b, m)) return;
    const due = dueDate(b.start, m);
    const date = due > today() ? today() : due;
    if (
      !confirm(
        "Record " +
          money(b.amount) +
          " for " +
          b.name +
          " on " +
          date +
          "? This adds an expense only. No payment will be sent.",
      )
    )
      return;
    save({
      ...d,
      entries: [
        {
          id: uid(),
          date,
          kind: "expense",
          name: b.name,
          amount: b.amount,
          category: b.category,
          note: "Monthly bill",
          billId: b.id,
        },
        ...d.entries,
      ],
    });
  }
  return (
    <>
      <div className="line">
        <h2>Monthly bills & subscriptions</h2>
        <button className="primary" onClick={() => c.open("bill")}>
          <Plus />
          New bill
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
      <div className="stats">
        {[
          ["Scheduled", money(sum(upcoming))],
          ["Still due", money(sum(unpaid))],
          ["Overdue", String(overdue.length)],
          ["Net after unpaid bills", money(cash.net - sum(unpaid))],
        ].map(([label, value]) => (
          <article key={label}>
            <div className="label">{label}</div>
            <strong>{value}</strong>
          </article>
        ))}
      </div>
      <article>
        <h2>
          <CalendarClock />
          Bill calendar
        </h2>
        <p>
          Recording a bill adds an expense. No automatic charges or bank
          transfers. Matching expenses with the same name, amount and category
          count as recorded.
        </p>
        {!d.bills.length && (
          <p>Track a repeating expense below or create a monthly reminder.</p>
        )}
        {[...upcoming, ...d.bills.filter((b) => !upcoming.includes(b))].map(
          (b) => {
            const settled = paid(d, b, m),
              due = dueDate(b.start, m);
            const state = b.paused
              ? "Paused"
              : b.start.slice(0, 7) > m
                ? "Starts " + b.start
                : settled
                  ? "Recorded " + settled.date
                  : due < today()
                    ? "Overdue · " + due
                    : "Due " + due;
            return (
              <div className="billrow" key={b.id}>
                <div>
                  <b>{b.name}</b>
                  <small>{state}</small>
                </div>
                <strong>{money(b.amount)}</strong>
                <div className="tools">
                  {!settled && upcoming.includes(b) && m <= current && (
                    <button className="secondary" onClick={() => record(b)}>
                      Record expense
                    </button>
                  )}
                  <button onClick={() => c.open("bill", b.id)}>Edit</button>
                  <button
                    onClick={() =>
                      save({
                        ...d,
                        bills: d.bills.map((k) =>
                          k.id === b.id ? { ...k, paused: !k.paused } : k,
                        ),
                      })
                    }
                  >
                    {b.paused ? "Resume" : "Pause"}
                  </button>
                  <button onClick={() => c.open("remove", b.id)}>Delete</button>
                </div>
              </div>
            );
          },
        )}
        <small>
          Changes to a schedule apply across the calendar. Recorded expenses
          remain in your ledger.
        </small>
      </article>
      <article>
        <h2>
          <CheckCircle2 />
          Recurring charges to review
        </h2>
        <p>
          Same description and category for three months, with amounts within
          10%. Confirm which ones really repeat.
        </p>
        {!review.length && (
          <small>No new recurring matches for {monthName(m)}.</small>
        )}
        {review.map((r) => (
          <div key={r.id} className="billrow">
            <b>{r.name}</b>
            <span>{money(r.amount)} / month</span>
            <button
              className="secondary"
              onClick={() =>
                save({
                  ...d,
                  bills: [
                    ...d.bills,
                    {
                      id: uid(),
                      name: r.name,
                      category: r.category,
                      amount: r.amount,
                      start: r.date,
                      paused: false,
                    },
                  ],
                })
              }
            >
              Track monthly
            </button>
          </div>
        ))}
      </article>
      <Forecast c={c} />
      <article>
        <h2>
          <TriangleAlert />
          Monthly checkup
        </h2>
        <p>
          {cash.rate === null
            ? "No positive net income recorded."
            : "Savings rate · " + cash.rate.toFixed(1) + "%"}
        </p>
        <p>
          {
            d.budgets.filter(
              (b) =>
                b.month === m &&
                (cash.categories.get(b.category) || 0) >= b.amount,
            ).length
          }{" "}
          category budgets at or over their limits.
        </p>
        <p>
          {
            d.goals.filter(
              (g) => g.date < today() && sum(g.contributions) < g.amount,
            ).length
          }{" "}
          unfinished goals past their target date today.
        </p>
      </article>
    </>
  );
}
