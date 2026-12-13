import { useState } from "react";
import {
  totals,
  monthly,
  shift,
  insights,
  type Entry,
} from "../../../packages/shared/index";
import { colors, monthName, type Context } from "./utils";
import { Lightbulb } from "lucide-react";
export function Flow({ c, rows }: { c: Context; rows?: Entry[] }) {
  const [period, set] = useState(6),
    [focus, hover] = useState<number | null>(null);
  const { m, d, money } = c;
  const months = rows
    ? [...new Set(rows.map((r) => r.date.slice(0, 7)))].sort()
    : Array.from({ length: period }, (_, i) => shift(m, i - period + 1));
  const data = months.map((x) =>
    totals(rows ? rows.filter((e) => e.date.startsWith(x)) : monthly(d, x)),
  );
  const max = Math.max(
    1,
    ...data.flatMap((t) => [Math.abs(t.income), Math.abs(t.expense)]),
  );
  return (
    <article className="flow">
      <div className="line">
        <h2>Cash flow</h2>
        {!rows && (
          <select
            aria-label="Chart period"
            value={period}
            onChange={(e) => set(+e.target.value)}
          >
            {[3, 6, 12].map((n) => (
              <option key={n} value={n}>
                Last {n} months
              </option>
            ))}
          </select>
        )}
      </div>
      <div className="legend">
        <i />
        Income <i /> Expenses
      </div>
      {months.length ? (
        <div className="graph">
          <div className="axis">
            {[1, 0.75, 0.5, 0.25, 0].map((n) => (
              <span key={n}>
                {new Intl.NumberFormat("en", {
                  notation: "compact",
                  maximumFractionDigits: 1,
                }).format((n * max) / 100)}
              </span>
            ))}
          </div>
          <div className="plot">
            {months.map((x, i) => (
              <button
                key={x}
                aria-label={
                  monthName(x) +
                  " income " +
                  money(data[i].income) +
                  " expenses " +
                  money(data[i].expense)
                }
                onMouseEnter={() => hover(i)}
                onClick={() => hover(i)}
                onFocus={() => hover(i)}
                onBlur={() => hover(null)}
                onMouseLeave={() => hover(null)}
              >
                <b
                  style={{
                    height: (Math.abs(data[i].income) * 100) / max + "%",
                  }}
                />
                <b
                  style={{
                    height: (Math.abs(data[i].expense) * 100) / max + "%",
                  }}
                />
                <small>{monthName(x).slice(0, 3)}</small>
              </button>
            ))}
          </div>
        </div>
      ) : (
        <p>No transactions in range.</p>
      )}
      <small className="hint">
        {focus !== null && data[focus]
          ? monthName(months[focus]) +
            " · " +
            money(data[focus].income) +
            " in · " +
            money(data[focus].expense) +
            " out"
          : "Select a month for exact totals · bars show absolute amounts"}
      </small>
    </article>
  );
}
export function Breakdown({ c, rows }: { c: Context; rows: Entry[] }) {
  const items = [...totals(rows).categories]
    .filter(([, v]) => v > 0)
    .sort((a, b) => b[1] - a[1]);
  const sum = items.reduce((s, x) => s + x[1], 0);
  let start = 0;
  const stops = items.map(([, v], i) => {
    const a = start;
    start += (v / sum) * 100;
    return colors[i % colors.length] + " " + a + "% " + start + "%";
  });
  const [active, set] = useState(-1);
  return (
    <article>
      <h2>Spending by category</h2>
      {sum ? (
        <>
          <div
            className="donut"
            style={{ background: "conic-gradient(" + stops.join(",") + ")" }}
          >
            <div>
              <small>
                {items[active]
                  ? c.d.categories.find((k) => k.id === items[active][0])?.name
                  : "Positive totals"}
              </small>
              <strong>{c.money(items[active]?.[1] ?? sum)}</strong>
            </div>
          </div>
          <div className="key">
            {items.map(([id, v], i) => (
              <button
                key={id}
                onMouseEnter={() => set(i)}
                onClick={() => set(i)}
                onMouseLeave={() => set(-1)}
                onBlur={() => set(-1)}
              >
                <i style={{ background: colors[i % colors.length] }} />
                {c.d.categories.find((x) => x.id === id)?.name}
                <strong>
                  {c.money(v)} · {((v / sum) * 100).toFixed(1)}%
                </strong>
              </button>
            ))}
          </div>
        </>
      ) : (
        <p>No positive spending totals for this period.</p>
      )}
    </article>
  );
}
export function Insights({ c }: { c: Context }) {
  const list = insights(c.d, c.m, c.money);
  return (
    <article className="tips">
      <h2>
        <Lightbulb /> Monthly insights
      </h2>
      {list.length ? (
        list.map((note, i) => <p key={i}>{note}</p>)
      ) : (
        <p>
          Add transactions to see your monthly summary and spending patterns.
        </p>
      )}
    </article>
  );
}
