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
const wait = () => new Promise((r) => setTimeout(r, 240));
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
await click("Planner");
has("Three-month net");
await click("Track monthly");
has("Recorded");
await click("Pause");
has("Paused");
await click("Resume");
await click("Files");
has("Download backup");
has("Download source ZIP");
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
await click("Planner");
await click("New bill");
fill("name", "Music");
fill("value", "5.50");
fill("category", "c9");
await click("Save bill");
has("Record expense");
globalThis.confirm = () => true;
await click("Record expense");
has("Recorded");
assert.equal((await read("b")).data.entries.length, 1);
await click("Files");
const picker = document.querySelector('input[aria-label="Import CSV file"]');
const file = {
  size: 100,
  text: async () =>
    "date,kind,description,category,amount,note,currency\n2024-01-01,expense,Uber,,12.50,,INR",
};
Object.defineProperty(picker, "files", { value: [file] });
picker.dispatchEvent(new w.Event("change", { bubbles: true }));
await wait();
has("Review before importing");
await click("Import 1 record");
assert.equal((await read("b")).data.entries.length, 2);
picker.dispatchEvent(new w.Event("change", { bubbles: true }));
await wait();
has("1 possible duplicates");
assert.equal((await read("b")).data.entries.length, 2);
const snapshot = (await read("b")).data;
const restoreInput = document.querySelector(
  'input[aria-label="Restore backup file"]',
);
const restoreFile = {
  size: 100,
  text: async () =>
    JSON.stringify({
      format: "finsight-v1",
      ledger: { ...snapshot, name: "Verified restore" },
    }),
};
Object.defineProperty(restoreInput, "files", { value: [restoreFile] });
restoreInput.dispatchEvent(new w.Event("change", { bubbles: true }));
await wait();
const restoreButton = document.querySelector("button.danger");
assert.equal(restoreButton.disabled, true);
restoreButton.closest("article").querySelector("input").click();
await wait();
await click("Replace workspace");
assert.equal((await read("b")).data.name, "Verified restore");
assert.equal((await read("a")).data.entries.length, 0);
console.log("Production bundle and simulated Worker workflows passed");
process.exit(0);
