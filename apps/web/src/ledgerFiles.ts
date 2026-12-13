import Papa from "papaparse";
import {
  schema,
  transaction,
  sideOf,
  cents,
  type Entry,
  type Ledger,
} from "../../../packages/shared/index";
import {
  autoCategory,
  splitDuplicates,
} from "../../../packages/shared/planning";
import { today, uid } from "./utils";
export function parseCsv(text: string, d: Ledger) {
  const parsed = Papa.parse<Record<string, string>>(text, {
    header: true,
    transformHeader: (s) => s.trim().toLowerCase(),
    skipEmptyLines: "greedy",
  });
  if (
    parsed.errors.length ||
    !parsed.data.length ||
    !["date", "kind", "description", "amount"].every((x) =>
      parsed.meta.fields?.includes(x),
    )
  )
    throw Error("Use the template headers and include at least one row.");
  if (parsed.data.length > 5000)
    throw Error("Import up to 5,000 rows at a time.");
  const rows = parsed.data.map((r, i) => {
    try {
      const kind = r.kind.trim().toLowerCase() as Entry["kind"];
      if (!["income", "expense", "reversal", "refund"].includes(kind))
        throw Error("Unknown transaction type.");
      if (r.currency?.trim() && r.currency.trim().toUpperCase() !== d.currency)
        throw Error("Expected currency " + d.currency + ".");
      const category = r.category?.trim()
        ? d.categories.find(
            (c) =>
              c.side === sideOf(kind) &&
              c.name.toLowerCase() === r.category.trim().toLowerCase(),
          )?.id
        : autoCategory(d, r.description, kind);
      if (!category)
        throw Error("Add a matching category for this transaction type.");
      if (r.date.trim() > today())
        throw Error("Future dates belong in the planner.");
      const result = transaction.safeParse({
        id: uid(),
        name: r.description,
        kind,
        category,
        amount: cents(r.amount),
        date: r.date.trim(),
        note: r.note || "",
      });
      if (!result.success)
        throw Error("Check the date, description and note length.");
      return result.data;
    } catch (e) {
      throw Error("Row " + (i + 2) + " · " + (e as Error).message);
    }
  });
  return splitDuplicates(d.entries, rows);
}
export function saveFile(name: string, data: string, type = "text/csv") {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([data], { type }));
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
export function exportRows(d: Ledger, rows: Entry[]) {
  const csv = Papa.unparse(
    rows.map((e) => ({
      date: e.date,
      kind: e.kind,
      description: e.name,
      category: d.categories.find((k) => k.id === e.category)?.name,
      amount: (e.amount / 100).toFixed(2),
      note: e.note,
      currency: d.currency,
    })),
    { escapeFormulae: true },
  );
  saveFile("finsight-" + today() + ".csv", csv);
}
export function backup(d: Ledger) {
  return JSON.stringify(
    { format: "finsight-v1", saved: new Date().toISOString(), ledger: d },
    null,
    2,
  );
}
export function restore(text: string) {
  const parsed = JSON.parse(text);
  if (parsed?.format !== "finsight-v1")
    throw Error("Select a FinSight JSON backup.");
  const result = schema.safeParse(parsed.ledger);
  if (!result.success)
    throw Error("Invalid ledger. " + result.error.issues[0].message);
  return result.data;
}
