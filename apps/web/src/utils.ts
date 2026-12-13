import {
  empty,
  shift,
  schema,
  type Ledger,
} from "../../../packages/shared/index";
export const today = () => {
  const d = new Date();
  return new Date(d.valueOf() - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
};
export const current = today().slice(0, 7);
export const monthName = (m: string) =>
  new Date(m + "-01T00:00:00").toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });
export const uid = () => crypto.randomUUID();
export const fmt = (currency: string) => (n: number) =>
  new Intl.NumberFormat(currency === "INR" ? "en-IN" : "en-US", {
    style: "currency",
    currency,
    minimumFractionDigits: n % 100 ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(n / 100);
export const colors = [
  "#137d69",
  "#ffc067",
  "#8882e7",
  "#54b9d3",
  "#ea8175",
  "#96bf63",
  "#c994bd",
  "#71829b",
  "#84532c",
  "#d3a909",
  "#6b90d8",
  "#a6cad1",
];
export function sample() {
  const d = empty("Riya Shah");
  for (let i = 5; i >= 0; i--) {
    const m = shift(current, -i);
    const rows: [string, number, number][] = [
      ["Monthly salary", 0, [82000, 79000, 77500, 75000, 75000, 69000][i]],
      ["Design project", 1, [12500, 4500, 9000, 3200, 8000, 3500][i]],
      ["Apartment rent", 3, 18000],
      ["Fresh market", 4, 4260 + i * 250],
      ["Metro pass", 6, 1450],
      ["Spotify", 9, 119],
      ["Corner Coffee", 5, 360 + i * 90],
      ["Electricity", 11, 1780 + i * 125],
      ["Home supplies", 7, [6290, 11800, 2040, 9600, 4300, 10800][i]],
      ["Dinner with friends", 5, 2100],
      ["Weekly groceries", 4, 2860],
      ["Cab ride", 6, 640],
    ];
    rows.forEach(([name, c, v], j) =>
      d.entries.unshift({
        id: uid(),
        name,
        amount: v * 100,
        category: "c" + c,
        kind: c < 3 ? "income" : "expense",
        date:
          m +
          "-" +
          String(Math.min(j + 1, i ? 28 : +today().slice(-2))).padStart(2, "0"),
        note: "",
      }),
    );
    for (const [i, v] of [
      [4, 8500],
      [5, 5000],
      [6, 3500],
      [7, 6000],
    ])
      d.budgets.push({
        id: uid(),
        category: "c" + i,
        amount: v * 100,
        month: m,
      });
  }
  d.goals = ["Emergency fund", "Japan trip", "New laptop"].map((name, i) => ({
    id: uid(),
    name,
    amount: [20000000, 14000000, 9500000][i],
    date: shift(current, i + 6) + "-20",
    contributions: [{ date: today(), amount: [14500000, 5600000, 2100000][i] }],
  }));
  return schema.parse(d);
}
export type Account = { data: Ledger; version: string };
export async function api<T>(
  path: string,
  body?: unknown,
  method = body ? "POST" : "GET",
): Promise<T> {
  const res = await fetch("/api/v1/" + path, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const payload = await res.json().catch(() => null);
  if (!res.ok || !payload)
    throw Error(
      payload?.error || "Cannot reach the finance service. Try again.",
    );
  return payload;
}
export type Context = {
  d: Ledger;
  m: string;
  money: (n: number) => string;
  open: (kind: string, id?: string) => void;
  save: (next: Ledger) => Promise<void>;
  demo: boolean;
};
