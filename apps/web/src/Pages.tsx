import { useState } from "react";
import { Link } from "react-router-dom";
import {
  Wallet,
  TrendingUp,
  TrendingDown,
  PiggyBank,
  Pencil,
  Trash2,
  Plus,
  Download,
  Upload,
  Printer,
  ReceiptText,
  Target,
} from "lucide-react";
import Papa from "papaparse";
import {
  cents,
  between,
  monthly,
  totals,
  signed,
  status,
  sum,
  shift,
  sideOf,
  currencies,
  type Entry,
  type Ledger,
} from "../../../packages/shared/index";
import { monthName, today, uid, type Context } from "./utils";
import { Flow, Breakdown, Insights } from "./Charts";
function Actions({ c, id, type }: { c: Context; id: string; type: string }) {
  return (
    <div className="tools">
      <button aria-label={"Edit " + type} onClick={() => c.open(type, id)}>
        <Pencil />
      </button>
      <button
        aria-label={"Delete " + type}
        onClick={() => c.open("remove", id)}
      >
        <Trash2 />
      </button>
    </div>
  );
}
export function Cards({
  c,
  rows,
  range = false,
}: {
  c: Context;
  rows: Entry[];
  range?: boolean;
}) {
  const a = totals(rows);
  const icons = [Wallet, TrendingUp, TrendingDown, PiggyBank];
  const previous = totals(monthly(c.d, shift(c.m, -1)));
  return (
    <div className="stats">
      {[
        range ? "Savings rate" : "Ledger balance",
        "Income",
        "Expenses",
        "Net savings",
      ].map((k, i) => {
        const Icon = icons[i],
          v = [totals(c.d.entries).net, a.income, a.expense, a.net][i],
          delta = v - [0, previous.income, previous.expense, previous.net][i];
        return (
          <article key={k}>
            <div className="label">
              <Icon />
              {k}
            </div>
            <strong>
              {range && i === 0
                ? a.rate === null
                  ? "—"
                  : a.rate.toFixed(1) + "%"
                : c.money(v)}
            </strong>
            <small>
              {range
                ? "Selected period"
                : !i
                  ? "All recorded transactions"
                  : i === 3
                    ? "Savings rate · " +
                      (a.rate === null ? "—" : a.rate.toFixed(1) + "%")
                    : monthly(c.d, shift(c.m, -1)).length
                      ? (delta > 0 ? "+" : "") +
                        c.money(delta) +
                        " vs prior month"
                      : "No prior month data"}
            </small>
          </article>
        );
      })}
    </div>
  );
}
function Table({
  c,
  rows,
  compact = false,
}: {
  c: Context;
  rows: Entry[];
  compact?: boolean;
}) {
  return rows.length ? (
    <div className="scroll">
      <table>
        <thead>
          <tr>
            <th>Description</th>
            <th>Category</th>
            <th>Date</th>
            <th>Amount</th>
            {!compact && <th>Actions</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((e) => (
            <tr key={e.id}>
              <td>
                <b>{e.name}</b>
                <small>
                  {e.kind}
                  {!compact && e.note ? " · " + e.note : ""}
                </small>
              </td>
              <td>
                <span className="tag">
                  {c.d.categories.find((k) => k.id === e.category)?.name}
                </span>
              </td>
              <td>{e.date}</td>
              <td className={signed(e) > 0 ? "good" : ""}>
                {signed(e) > 0 ? "+" : ""}
                {c.money(signed(e))}
              </td>
              {!compact && (
                <td>
                  <Actions c={c} type="transaction" id={e.id} />
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  ) : (
    <Empty text="No transactions in this period." />
  );
}
function Empty({ text }: { text: string }) {
  return (
    <div className="empty">
      <ReceiptText />
      <p>{text}</p>
    </div>
  );
}
function latest(entries: Entry[]) {
  return [...entries].sort((a, b) => b.date.localeCompare(a.date));
}
export function Dashboard({ c }: { c: Context }) {
  const rows = monthly(c.d, c.m);
  return (
    <>
      <Cards c={c} rows={rows} />
      <div className="split">
        <Flow c={c} />
        <Breakdown rows={rows} c={c} />
      </div>
      <div className="split">
        <article>
          <div className="line">
            <h2>Recent transactions</h2>
            <Link to="/transactions">View all</Link>
          </div>
          <Table c={c} rows={latest(rows).slice(0, 5)} compact />
        </article>
        <article>
          <div className="line">
            <h2>Budget tracker</h2>
            <Link to="/budgets">Manage</Link>
          </div>
          <Plans c={c} compact />
        </article>
      </div>
      <div className="split">
        <article>
          <div className="line">
            <h2>Savings goals</h2>
            <Link to="/goals">Manage</Link>
          </div>
          <Plans c={c} goals compact />
        </article>
        <Insights c={c} />
      </div>
    </>
  );
}
export function Plans({
  c,
  goals = false,
  compact = false,
}: {
  c: Context;
  goals?: boolean;
  compact?: boolean;
}) {
  const { d, m, money } = c;
  const a = totals(monthly(d, m)),
    last = shift(m, -1),
    prev = totals(monthly(d, last));
  const list = goals ? d.goals : d.budgets.filter((b) => b.month === m);
  const type = goals ? "goal" : "budget";
  return (
    <>
      {!compact && (
        <div className="line">
          <p>
            {goals
              ? "Goal contributions do not change your ledger balance."
              : "Monthly limits · " + money(sum(list)) + " allocated"}
          </p>
          <button className="primary" onClick={() => c.open(type)}>
            <Plus />
            New {type}
          </button>
        </div>
      )}
      {!list.length && <Empty text={"No " + type + "s yet."} />}
      <div className={compact ? "mini" : "plans"}>
        {list.slice(0, compact ? 3 : undefined).map((x) => {
          const goal = "contributions" in x;
          const used = goal
            ? sum(x.contributions)
            : a.categories.get(x.category) || 0;
          const s = status(used, x.amount);
          const old = goal
            ? null
            : d.budgets.find(
                (b) => b.month === last && b.category === x.category,
              );
          return (
            <article key={x.id}>
              <div className="line">
                <h3>
                  {goal ? (
                    <>
                      <Target />
                      {x.name}
                    </>
                  ) : (
                    d.categories.find((y) => y.id === x.category)?.name
                  )}
                </h3>
                {!compact ? (
                  <Actions c={c} id={x.id} type={type} />
                ) : (
                  <b>{s.percent.toFixed(0)}%</b>
                )}
              </div>
              <div className="line">
                <small>
                  {money(used)} of {money(x.amount)}
                </small>
                {!compact && <b>{s.percent.toFixed(1)}%</b>}
              </div>
              <progress
                className={!goal && s.percent >= 80 ? "warning" : ""}
                value={Math.max(0, Math.min(100, s.percent))}
                max="100"
              />
              {!compact && (
                <>
                  <p>
                    {goal
                      ? s.remaining === 0
                        ? "Completed"
                        : "Target · " + x.date
                      : s.level}{" "}
                    · {money(Math.abs(s.remaining))}{" "}
                    {s.remaining < 0 ? "over" : "left"}
                  </p>
                  {goal ? (
                    <>
                      <button
                        className="secondary"
                        disabled={!s.remaining}
                        onClick={() => c.open("contribution", x.id)}
                      >
                        Add contribution
                      </button>
                      <details>
                        <summary>
                          Contributions ({x.contributions.length})
                        </summary>
                        {x.contributions.map((v, i) => (
                          <div className="line" key={i}>
                            <p>
                              {v.date} · {money(v.amount)}
                            </p>
                            <button
                              onClick={async () => {
                                if (confirm("Remove this contribution?"))
                                  try {
                                    await c.save({
                                      ...d,
                                      goals: d.goals.map((y) =>
                                        y.id === x.id
                                          ? {
                                              ...y,
                                              contributions:
                                                y.contributions.filter(
                                                  (_, j) => i !== j,
                                                ),
                                            }
                                          : y,
                                      ),
                                    });
                                  } catch (e) {
                                    alert((e as Error).message);
                                  }
                              }}
                            >
                              Remove
                            </button>
                          </div>
                        ))}
                      </details>
                    </>
                  ) : (
                    <small>
                      Prior month ·{" "}
                      {money(prev.categories.get(x.category) || 0)} spent
                      {old ? " of " + money(old.amount) : ""}
                    </small>
                  )}
                </>
              )}
            </article>
          );
        })}
      </div>
    </>
  );
}
function Range({
  from,
  to,
  set,
}: {
  from: string;
  to: string;
  set: (a: string, b: string) => void;
}) {
  return (
    <>
      <label>
        From
        <input
          type="date"
          value={from}
          max={to || undefined}
          onChange={(e) => set(e.target.value, to)}
        />
      </label>
      <label>
        To
        <input
          type="date"
          min={from || undefined}
          value={to}
          onChange={(e) => set(from, e.target.value)}
        />
      </label>
      {to && from > to && <span role="alert">End must follow start.</span>}
    </>
  );
}
export function Transactions({ c }: { c: Context }) {
  const { d } = c;
  const [q, query] = useState(""),
    [category, cat] = useState(""),
    [kind, setKind] = useState(""),
    [[from, to], set] = useState(["", ""]),
    [page, paginate] = useState(0),
    [error, err] = useState("");
  const rows = latest(
    between(d.entries, from, to || "9999-12-31").filter(
      (e) =>
        (!kind || e.kind === kind) &&
        (!category || e.category === category) &&
        (e.name + " " + e.note).toLowerCase().includes(q.toLowerCase()),
    ),
  );
  const last = Math.max(0, Math.ceil(rows.length / 10) - 1),
    index = Math.min(page, last);
  function download() {
    const csv = Papa.unparse(
      rows.map((e) => ({
        date: e.date,
        kind: e.kind,
        description: e.name,
        category: d.categories.find((x) => x.id === e.category)?.name,
        amount: (e.amount / 100).toFixed(2),
        note: e.note,
        currency: d.currency,
      })),
      { escapeFormulae: true },
    );
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    a.download = "finsight.csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  async function upload(file: File) {
    try {
      if (file.size > 2000000) throw Error("Choose a CSV smaller than 2 MB.");
      const parsed = Papa.parse<Record<string, string>>(await file.text(), {
        header: true,
        skipEmptyLines: "greedy",
      });
      if (parsed.errors.length || !parsed.data.length)
        throw Error("Check CSV headers and rows.");
      const entries = parsed.data.map((r, i) => {
        const kind = r.kind as Entry["kind"];
        const category = d.categories.find(
          (x) => x.name === r.category && sideOf(kind) === x.side,
        );
        if (
          !category ||
          (r.currency && r.currency !== d.currency) ||
          r.date > today()
        )
          throw Error("Check category, date and currency at row " + (i + 2));
        return {
          id: uid(),
          name: r.description,
          category: category.id,
          date: r.date,
          amount: cents(r.amount || ""),
          kind,
          note: r.note || "",
        };
      });
      if (
        confirm(
          "Add " + entries.length + " rows? Duplicate records are not removed.",
        )
      )
        await c.save({ ...d, entries: [...entries, ...d.entries] });
      err("");
    } catch (e) {
      err((e as Error).message);
    }
  }
  return (
    <article>
      <div className="line">
        <h2>All transactions</h2>
        <div className="tools">
          <label className="secondary">
            <Upload />
            Import CSV
            <input
              hidden
              type="file"
              accept=".csv"
              onChange={(e) => {
                if (e.target.files?.[0]) upload(e.target.files[0]);
                e.target.value = "";
              }}
            />
          </label>
          <button
            disabled={!rows.length}
            className="secondary"
            onClick={download}
          >
            <Download />
            Export
          </button>
        </div>
      </div>
      <details>
        <summary>CSV format</summary>
        <p>date,kind,description,category,amount,note,currency</p>
        <p>
          Use YYYY-MM-DD, income / expense / refund / reversal, an existing
          category name and positive amounts in {d.currency}.
        </p>
      </details>
      {error && <p role="alert">{error}</p>}
      <div className="filters" onChange={() => paginate(0)}>
        <label>
          Search
          <input
            placeholder="Description or note"
            value={q}
            onChange={(e) => query(e.target.value)}
          />
        </label>
        <label>
          Type
          <select value={kind} onChange={(e) => setKind(e.target.value)}>
            <option value="">All types</option>
            {["income", "expense", "refund", "reversal"].map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
        </label>
        <label>
          Category
          <select value={category} onChange={(e) => cat(e.target.value)}>
            <option value="">All categories</option>
            {d.categories.map((k) => (
              <option key={k.id} value={k.id}>
                {k.name}
              </option>
            ))}
          </select>
        </label>
        <Range from={from} to={to} set={(a, b) => set([a, b])} />
      </div>
      <Table c={c} rows={rows.slice(index * 10, index * 10 + 10)} />
      <div className="line pager">
        <small>
          {rows.length} records · Page {index + 1} of {last + 1}
        </small>
        <div className="tools">
          <button disabled={!index} onClick={() => paginate(index - 1)}>
            Previous
          </button>
          <button disabled={index === last} onClick={() => paginate(index + 1)}>
            Next
          </button>
        </div>
      </div>
    </article>
  );
}
export function Analytics({ c }: { c: Context }) {
  const end = new Date(Date.parse(shift(c.m, 1) + "-01") - 86400000)
    .toISOString()
    .slice(0, 10);
  const [[from, actual], set] = useState([shift(c.m, -5) + "-01", end]);
  const rows = between(c.d.entries, from, actual || "9999-12-31");
  return (
    <>
      <div className="filters">
        <Range from={from} to={actual} set={(a, b) => set([a, b])} />
        <button className="secondary" onClick={() => window.print()}>
          <Printer />
          Print report
        </button>
      </div>
      <div className="report-title">
        <h2>Cash-flow report</h2>
        <small>
          {from || "Beginning"} to {actual || "Latest"} · {c.d.currency}
        </small>
      </div>
      <Cards c={c} rows={rows} range />
      <div className="split">
        <Flow c={c} rows={rows} />
        <Breakdown c={c} rows={rows} />
      </div>
      <article>
        <h2>Monthly statement</h2>
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>Month</th>
                <th>Income</th>
                <th>Expenses</th>
                <th>Net savings</th>
              </tr>
            </thead>
            <tbody>
              {[...new Set(rows.map((e) => e.date.slice(0, 7)))]
                .sort()
                .reverse()
                .map((m) => {
                  const t = totals(rows.filter((r) => r.date.startsWith(m)));
                  return (
                    <tr key={m}>
                      <td>{monthName(m)}</td>
                      <td>{c.money(t.income)}</td>
                      <td>{c.money(t.expense)}</td>
                      <td>{c.money(t.net)}</td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </div>
      </article>
      <h2>{monthName(c.m)} · Full month</h2>
      <Insights c={c} />
    </>
  );
}
export function Settings({ c, mode }: { c: Context; mode: string }) {
  const { d } = c;
  const [error, setError] = useState("");
  return (
    <div className="split">
      <article>
        <h2>Profile & preferences</h2>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const fields = new FormData(e.currentTarget);
            try {
              await c.save({
                ...d,
                name: String(fields.get("name")),
                currency: (fields.get("currency") ||
                  d.currency) as Ledger["currency"],
              });
              setError("");
            } catch (e) {
              setError((e as Error).message);
            }
          }}
        >
          <label>
            Display name
            <input name="name" required maxLength={60} defaultValue={d.name} />
          </label>
          <label>
            Ledger currency
            <select
              name="currency"
              defaultValue={d.currency}
              disabled={
                !!(d.entries.length + d.budgets.length + d.goals.length)
              }
            >
              {currencies.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
          <small>
            Choose before recording amounts. FinSight does not convert
            currencies.
          </small>
          {error && <p role="alert">{error}</p>}
          <button className="primary">Save preferences</button>
        </form>
        <hr />
        <h2>Security</h2>
        <p>
          {c.demo
            ? "Demo data is held in memory only."
            : mode === "sites"
              ? "Your private workspace uses ChatGPT sign-in. Manage credentials through your ChatGPT account."
              : "Your sign-in expires after two hours."}
        </p>
        <p>
          All balances are calculated from your entries. No bank account is
          connected.
        </p>
      </article>
      <article>
        <div className="line">
          <h2>Categories</h2>
          <button className="secondary" onClick={() => c.open("category")}>
            Add category
          </button>
        </div>
        {d.categories.map((x) => (
          <div key={x.id} className="line category">
            <div>
              {x.name}
              <small>{x.side}</small>
            </div>
            <Actions c={c} id={x.id} type="category" />
          </div>
        ))}
      </article>
    </div>
  );
}
