import { Schema, model } from "mongoose";
import { empty, type Ledger } from "../../../packages/shared/index.js";
export type Account = { id: string; email: string; hash: string };
export interface Store {
  register(email: string, hash: string, name: string): Promise<string>;
  find(email: string): Promise<Account | null>;
  read(id: string): Promise<{ version: string; data: Ledger } | null>;
  save(id: string, version: string, data: Ledger): Promise<boolean>;
}
const name = { type: String, required: true, maxlength: 90 };
const base = { id: { type: String, required: true }, name };
const money = {
  type: Number,
  required: true,
  min: 1,
  max: 100000000000,
  validate: Number.isSafeInteger,
};
const options = { _id: false, timestamps: true } as const;
const category = new Schema(
  { ...base, side: { type: String, enum: ["income", "expense"] } },
  options,
);
const entry = new Schema(
  {
    ...base,
    amount: money,
    category: String,
    kind: { type: String, enum: ["income", "expense", "refund", "reversal"] },
    note: String,
    billId: String,
    date: String,
  },
  options,
);
const budget = new Schema(
  { id: String, amount: money, month: String, category: String },
  options,
);
const goal = new Schema(
  {
    ...base,
    amount: money,
    date: String,
    contributions: [new Schema({ amount: money, date: String }, options)],
  },
  options,
);
const user = new Schema(
  {
    email: { type: String, required: true, unique: true },
    hash: { type: String, required: true, select: false },
    version: { type: Number, default: 0 },
    data: {
      name,
      currency: String,
      categories: [category],
      entries: [entry],
      budgets: [budget],
      goals: [goal],
      bills: [
        new Schema(
          {
            ...base,
            amount: money,
            category: String,
            start: String,
            paused: Boolean,
          },
          options,
        ),
      ],
    },
  },
  { timestamps: true },
);
const User = model("User", user);
export const mongo: Store = {
  async register(email, hash, name) {
    return (await User.create({ email, hash, data: empty(name) })).id;
  },
  async find(email) {
    const row = await User.findOne({ email }).select("+hash");
    return row ? { id: row.id, email, hash: row.hash } : null;
  },
  async read(id) {
    const row = await User.findById(id).lean();
    return row
      ? { version: String(row.version), data: row.data as Ledger }
      : null;
  },
  async save(id, version, data) {
    if (!/^\d+$/.test(version)) return false;
    return (
      (
        await User.updateOne(
          { _id: id, version: Number(version) },
          { $set: { data }, $inc: { version: 1 } },
          { runValidators: true },
        )
      ).matchedCount === 1
    );
  },
};
