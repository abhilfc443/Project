import { autoCategory } from "../../../packages/shared/planning";
import { useEffect } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { useForm } from "react-hook-form";
import { X } from "lucide-react";
import {
  cents,
  sideOf,
  sum,
  type Entry,
  type Category,
  type Goal,
  type Budget,
  type Bill,
} from "../../../packages/shared/index";
import { uid, today, type Context } from "./utils";
export type Kind =
  | "transaction"
  | "bill"
  | "budget"
  | "goal"
  | "category"
  | "contribution"
  | "remove";
export function Edit({
  c,
  type,
  id,
  close,
}: {
  c: Context;
  type: Kind;
  id?: string;
  close: () => void;
}) {
  const { d } = c;
  const bill = d.bills.find((x) => x.id === id);
  const tx = d.entries.find((x) => x.id === id),
    b = d.budgets.find((x) => x.id === id),
    g = d.goals.find((x) => x.id === id),
    cat = d.categories.find((x) => x.id === id);
  const del = type === "remove",
    add = type === "contribution";
  const {
    register,
    setValue,
    watch,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<Record<string, string>>({
    defaultValues: {
      kind: tx?.kind || "expense",
      name: (tx || g || cat || bill)?.name || "",
      note: tx?.note || "",
      value: add
        ? ""
        : id
          ? String(((tx || g || b || bill)?.amount ?? 0) / 100)
          : "",
      side: cat?.side || "expense",
      category: tx?.category || b?.category || bill?.category || "",
      date: add
        ? today()
        : tx?.date ||
          g?.date ||
          bill?.start ||
          (type === "goal" ? "" : today()),
      month: b?.month || c.m,
    },
  });
  const kind = watch("kind") as Entry["kind"];
  const description = watch("name");
  const suggestion = autoCategory(d, description, kind);
  const selected = watch("category");
  useEffect(() => {
    if (type !== "transaction") return;
    const valid = d.categories.some(
      (x) => x.id === selected && x.side === sideOf(kind),
    );
    if (!valid && selected) setValue("category", "");
  }, [kind, selected, d, type, setValue]);
  const choices = d.categories.filter(
    (x) =>
      x.side ===
      (type === "budget" || type === "bill" ? "expense" : sideOf(kind)),
  );
  async function submit(v: Record<string, string>) {
    try {
      const next = structuredClone(d);
      if (del) {
        next.bills = next.bills.filter((x) => x.id !== id);
        next.entries = next.entries
          .filter((x) => x.id !== id)
          .map((x) => (x.billId === id ? { ...x, billId: undefined } : x));
        next.budgets = next.budgets.filter((x) => x.id !== id);
        next.goals = next.goals.filter((x) => x.id !== id);
        next.categories = next.categories.filter((x) => x.id !== id);
      } else {
        const record = { id: id || uid(), name: v.name?.trim() };
        const amount = type === "category" ? 0 : cents(v.value);
        const put = <T extends { id: string }>(xs: T[], item: T) => [
          item,
          ...xs.filter((x) => x.id !== item.id),
        ];
        if (type === "bill")
          next.bills = put<Bill>(next.bills, {
            ...record,
            category: v.category,
            amount,
            start: v.date,
            paused: bill?.paused ?? false,
          });
        if (type === "transaction")
          next.entries = put<Entry>(next.entries, {
            ...record,
            kind,
            billId: kind === "expense" ? tx?.billId : undefined,
            date: v.date,
            note: v.note,
            category: v.category,
            amount,
          });
        if (type === "budget")
          next.budgets = put<Budget>(next.budgets, {
            id: record.id,
            month: v.month,
            category: v.category,
            amount,
          });
        if (type === "category")
          next.categories = put<Category>(next.categories, {
            ...record,
            side: v.side as Category["side"],
          });
        if (type === "goal")
          next.goals = put<Goal>(next.goals, {
            ...record,
            amount,
            date: v.date,
            contributions: g?.contributions || [],
          });
        if (add)
          next.goals
            .find((x) => x.id === id)!
            .contributions.push({ amount, date: v.date });
      }
      await c.save(next);
      close();
    } catch (e) {
      setError("root", { message: (e as Error).message });
    }
  }
  return (
    <Dialog.Root open onOpenChange={(v) => !v && close()}>
      <Dialog.Portal>
        <Dialog.Overlay className="shade" />
        <Dialog.Content className="modal" aria-describedby={undefined}>
          <div className="line">
            <Dialog.Title>
              {del
                ? "Delete record?"
                : add
                  ? "Contribute to " + g?.name
                  : (id ? "Edit " : "New ") + type}
            </Dialog.Title>
            <Dialog.Close aria-label="Close">
              <X />
            </Dialog.Close>
          </div>
          <form onSubmit={handleSubmit(submit)}>
            {del ? (
              <p>
                This removes the selected record and recalculates your totals.
                This action cannot be undone.
              </p>
            ) : (
              <>
                {type === "transaction" && (
                  <label>
                    Type
                    <select {...register("kind")}>
                      <option value="expense">Expense</option>
                      <option value="income">Income</option>
                      <option value="refund">Expense refund</option>
                      <option value="reversal">Income reversal</option>
                    </select>
                  </label>
                )}
                {type === "category" && (
                  <label>
                    Type
                    <select {...register("side")}>
                      <option value="expense">Expense</option>
                      <option value="income">Income</option>
                    </select>
                  </label>
                )}
                {type !== "budget" && !add && (
                  <label>
                    {type === "transaction" ? "Description" : "Name"}
                    <input required maxLength={90} {...register("name")} />
                  </label>
                )}
                {type !== "category" && (
                  <label>
                    {type === "goal"
                      ? "Target"
                      : type === "budget"
                        ? "Monthly limit"
                        : "Amount"}{" "}
                    ({d.currency})
                    <input
                      required
                      inputMode="decimal"
                      placeholder="0.00"
                      {...register("value")}
                    />
                  </label>
                )}
                {(type === "transaction" ||
                  type === "budget" ||
                  type === "bill") && (
                  <label>
                    Category
                    <select required {...register("category")}>
                      <option value="">Choose category</option>
                      {choices.map((x) => (
                        <option key={x.id} value={x.id}>
                          {x.name}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                {type === "transaction" &&
                  suggestion &&
                  suggestion !== selected && (
                    <button
                      type="button"
                      onClick={() => setValue("category", suggestion)}
                    >
                      Use suggested category ·{" "}
                      {d.categories.find((x) => x.id === suggestion)?.name}
                    </button>
                  )}
                {type === "budget" ? (
                  <label>
                    Month
                    <input required type="month" {...register("month")} />
                  </label>
                ) : (
                  type !== "category" && (
                    <label>
                      {type === "goal"
                        ? "Target date"
                        : type === "bill"
                          ? "First due date"
                          : "Date"}
                      <input
                        required
                        type="date"
                        max={
                          type === "goal" || type === "bill"
                            ? undefined
                            : today()
                        }
                        {...register("date")}
                      />
                    </label>
                  )
                )}
                {type === "transaction" && (
                  <label>
                    Notes
                    <input maxLength={350} {...register("note")} />
                  </label>
                )}
                {add && g && (
                  <p>
                    {c.money(g.amount - sum(g.contributions))} remaining.
                    Contributions earmark money without adding an expense.
                  </p>
                )}
              </>
            )}
            {errors.root && <p role="alert">{errors.root.message}</p>}
            <button
              disabled={isSubmitting}
              className={del ? "danger" : "primary"}
            >
              {isSubmitting ? "Saving…" : del ? "Delete" : "Save " + type}
            </button>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
