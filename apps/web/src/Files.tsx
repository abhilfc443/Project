import { useState, useRef } from "react";
import { Link } from "react-router-dom";
import {
  Download,
  Upload,
  FileSpreadsheet,
  Archive,
  FileText,
  FolderOpen,
} from "lucide-react";
import { type Entry, type Ledger } from "../../../packages/shared/index";
import { type Context, today } from "./utils";
import { saveFile, parseCsv, exportRows, backup, restore } from "./ledgerFiles";
function Picker({
  title,
  ext,
  onFile,
}: {
  title: string;
  ext: string;
  onFile: (file: File) => void;
}) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <>
      <input
        hidden
        type="file"
        aria-label={title + " file"}
        accept={ext}
        ref={ref}
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onFile(file);
          e.target.value = "";
        }}
      />
      <button className="secondary" onClick={() => ref.current?.click()}>
        <Upload />
        {title}
      </button>
    </>
  );
}
export function Csv({ c, rows }: { c: Context; rows: Entry[] }) {
  const [review, set] = useState<ReturnType<typeof parseCsv> | null>(null),
    [include, toggle] = useState(false),
    [error, warn] = useState(""),
    [busy, lock] = useState(false);
  const { d } = c;
  const batch = review
    ? [...review.fresh, ...(include ? review.duplicates : [])]
    : [];
  async function load(file: File) {
    set(null);
    toggle(false);
    warn("");
    lock(true);
    try {
      if (file.size > 2000000) throw Error("Choose a CSV smaller than 2 MB.");
      set(parseCsv(await file.text(), d));
    } catch (e) {
      warn((e as Error).message);
    } finally {
      lock(false);
    }
  }
  async function apply() {
    lock(true);
    try {
      await c.save({ ...d, entries: [...batch, ...d.entries] });
      set(null);
      warn("");
    } catch (e) {
      warn((e as Error).message);
    } finally {
      lock(false);
    }
  }
  return (
    <div className="csv">
      <div className="tools">
        <Picker title="Import CSV" ext=".csv,text/csv" onFile={load} />
        <button
          className="secondary"
          disabled={!rows.length}
          onClick={() => exportRows(d, rows)}
        >
          <Download />
          Export CSV
        </button>
        <button
          onClick={() =>
            saveFile(
              "finsight-template.csv",
              "date,kind,description,category,amount,note,currency\r\n",
            )
          }
        >
          Download template
        </button>
      </div>
      {busy && <p>Processing…</p>}
      {error && <p role="alert">{error}</p>}
      {review && (
        <article className="review">
          <h3>Review before importing</h3>
          <p>
            {review.fresh.length} new · {review.duplicates.length} possible
            duplicates
          </p>
          {review.duplicates.length > 0 && (
            <label className="checkline">
              <input
                type="checkbox"
                checked={include}
                onChange={(e) => toggle(e.target.checked)}
              />
              Include possible duplicates
            </label>
          )}
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Description</th>
                  <th>Category</th>
                  <th>Amount</th>
                </tr>
              </thead>
              <tbody>
                {[...review.fresh, ...review.duplicates].map((x, i) => (
                  <tr key={x.id}>
                    <td>{x.date}</td>
                    <td>
                      {x.name}
                      <small>
                        {x.kind}
                        {i >= review.fresh.length
                          ? " · Possible duplicate"
                          : ""}
                      </small>
                    </td>
                    <td>
                      {d.categories.find((t) => t.id === x.category)?.name}
                    </td>
                    <td>{c.money(x.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="tools">
            <button
              className="primary"
              disabled={busy || !batch.length}
              onClick={apply}
            >
              Import {batch.length} {batch.length === 1 ? "record" : "records"}
            </button>
            <button
              onClick={() => {
                set(null);
                warn("");
              }}
            >
              Cancel
            </button>
          </div>
        </article>
      )}
    </div>
  );
}
export function Files({ c }: { c: Context }) {
  const [pending, set] = useState<Ledger | null>(null),
    [error, warn] = useState(""),
    [confirmed, check] = useState(false);
  const { d } = c;
  async function load(file: File) {
    set(null);
    warn("");
    check(false);
    try {
      if (file.size > 30000000) throw Error("Backup exceeds 30 MB.");
      set(restore(await file.text()));
    } catch (e) {
      warn(
        e instanceof SyntaxError
          ? "This file is not valid JSON."
          : (e as Error).message,
      );
    }
  }
  async function apply() {
    if (!pending || !confirmed) return;
    try {
      await c.save(pending);
      set(null);
      warn("");
    } catch (e) {
      warn((e as Error).message);
    }
  }
  return (
    <>
      <article>
        <h2>
          <FileSpreadsheet />
          Transaction files
        </h2>
        <p>
          Use positive amounts in {d.currency}, YYYY-MM-DD dates and the types
          income, expense, refund or reversal. Leave the category blank to use
          past matches or recognized descriptions. Review the suggested
          categories before saving.
        </p>
        <Csv c={c} rows={d.entries} />
        <small>
          CSV files up to 2 MB. For a filtered export, use Transactions.
        </small>
      </article>
      <article>
        <h2>
          <Archive />
          Full workspace backup
        </h2>
        <p>
          Includes your ledger, categories, budgets, goals and bill schedules.
          The JSON file contains private financial data in plain text. Keep it
          in a secure location.
        </p>
        <div className="tools">
          <button
            className="primary"
            onClick={() =>
              saveFile(
                "finsight-" + (c.demo ? "demo-" : "") + today() + ".json",
                backup(d),
                "application/json",
              )
            }
          >
            <Download />
            Download backup
          </button>
          <Picker
            title="Restore backup"
            ext=".json,application/json"
            onFile={load}
          />
        </div>
        {error && <p role="alert">{error}</p>}
        {pending && (
          <article className="review">
            <h3>
              Restore {pending.name} · {pending.currency}
            </h3>
            <p>
              {pending.entries.length} transactions · {pending.budgets.length}{" "}
              budgets · {pending.goals.length} goals · {pending.bills.length}{" "}
              bills
            </p>
            <label className="checkline">
              <input
                type="checkbox"
                checked={confirmed}
                onChange={(e) => check(e.target.checked)}
              />
              Replace my current workspace, including all {d.entries.length}{" "}
              existing transactions. This cannot be undone.
            </label>
            <div className="tools">
              <button className="danger" disabled={!confirmed} onClick={apply}>
                Replace workspace
              </button>
              <button onClick={() => set(null)}>Cancel</button>
            </div>
          </article>
        )}
      </article>
      <div className="split">
        <article>
          <h2>
            <FileText />
            Statements
          </h2>
          <p>
            Choose a date range in Analytics, then use Print report to print or
            save a PDF.
          </p>
          <Link to="/analytics">Open reports</Link>
        </article>
        <article>
          <h2>
            <FolderOpen />
            Project files
          </h2>
          <p>
            Public code and documentation. Your private records are excluded.
          </p>
          <div className="tools">
            <a
              href="https://github.com/abhilfc443/Project"
              target="_blank"
              rel="noreferrer"
            >
              Browse GitHub
            </a>
            <a href="https://codeload.github.com/abhilfc443/Project/zip/refs/heads/main">
              Download source ZIP
            </a>
          </div>
        </article>
      </div>
    </>
  );
}
