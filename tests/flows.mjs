import { JSDOM } from "jsdom";
import assert from "node:assert/strict";
import worker from "../dist/server/index.js";
const bucket = new Map();
const env = {
  BUCKET: {
    get: (k) => bucket.get(k),
    put: (key, text, { onlyIf }) => {
      if (bucket.get(key)?.etag !== onlyIf.etagMatches) return null;
      const f = { etag: crypto.randomUUID(), json: () => JSON.parse(text) };
      bucket.set(key, f);
      return f;
    },
  },
};
const origin = "https://example.org";
const request = (user, path, opts = {}) =>
  worker.fetch(
    new Request(origin + path, {
      ...opts,
      headers: {
        ...opts.headers,
        origin,
        ...(user ? { "oai-authenticated-user-id": user } : {}),
      },
    }),
    env,
  );
const url = "/api/v1/ledger";
assert.equal((await request("", url)).status, 401);
const read = async (u) => (await request(u, url)).json();
const opts = {
  method: "PUT",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(await read("a")),
};
assert.equal((await request("a", url, opts)).status, 200);
assert.equal((await request("a", url, opts)).status, 409);
assert.equal((await read("b")).version, "");
const html = await (await request("b", "/")).text();
const { window: w } = new JSDOM(html, { url: origin, pretendToBeVisual: true });
for (const key of [
  "window",
  "document",
  "Element",
  "HTMLElement",
  "HTMLInputElement",
  "HTMLSelectElement",
  "HTMLButtonElement",
  "Node",
  "NodeFilter",
  "MutationObserver",
  "getComputedStyle",
  "FormData",
  "CustomEvent",
  "Event",
  "MouseEvent",
  "location",
  "history",
  "sessionStorage",
  "localStorage",
  "DocumentFragment",
  "requestAnimationFrame",
  "cancelAnimationFrame",
])
  globalThis[key] = w[key];
globalThis.fetch = (path, opts) => request("b", path, opts);
const wait = () => new Promise((r) => setTimeout(r, 100));
await import(
  "../apps/web/dist" + document.querySelector("script").getAttribute("src")
);
await wait();
const has = (s) =>
  assert.ok(
    document.body.textContent.includes(s),
    s + " missing: " + document.body.textContent.slice(-300),
  );
async function click(label) {
  const target = Array.from(document.querySelectorAll("button,a")).find(
    (x) => x.textContent === label,
  );
  assert.ok(target, "missing " + label);
  target.click();
  await wait();
}
function fill(key, value) {
  const el = document.querySelector('[name="' + key + '"]');
  assert.ok(el, key);
  Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), "value").set.call(
    el,
    value,
  );
  el.dispatchEvent(new w.Event("input", { bubbles: true }));
  el.dispatchEvent(new w.Event("change", { bubbles: true }));
}
await click("Explore demo");
has("Ledger balance");
has("Apartment rent");
await click("Transactions");
has("72 records");
await click("Budgets");
has("Over limit");
await click("Savings goals");
has("Emergency fund");
await click("Analytics");
has("Possible subscription");
await click("Settings");
has("Categories");
assert.equal((await read("b")).data.entries.length, 0);
await click("Exit demo");
await click("Get started");
has("No transactions");
await click("Add transaction");
fill("name", "Test rent");
fill("value", "100.02");
fill("category", "c3");
await click("Save transaction");
has("Test rent");
assert.equal((await read("b")).data.entries[0].amount, 10002);
await click("Budgets");
await click("New budget");
fill("value", "110");
fill("category", "c3");
await click("Save budget");
has("Near limit");
await click("Savings goals");
await click("New goal");
fill("name", "Trip");
fill("date", "2030-04-01");
fill("value", "300");
await click("Save goal");
has("Trip");
await click("Add contribution");
fill("value", "150");
await click("Save contribution");
has("50.0%");
await click("Transactions");
document.querySelector('[aria-label="Edit transaction"]').click();
await wait();
fill("value", "120");
await click("Save transaction");
assert.equal((await read("b")).data.entries[0].amount, 12000);
document.querySelector('[aria-label="Delete transaction"]').click();
await wait();
await click("Delete");
assert.equal((await read("b")).data.entries.length, 0);
assert.equal((await read("a")).data.goals.length, 0);
console.log("Production bundle and simulated Worker workflows passed");
process.exit(0);
