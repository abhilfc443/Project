import test from "node:test";
import assert from "node:assert/strict";
import { hash, verify } from "../apps/api/src/password.js";

test("scrypt accepts existing password hashes and rejects incorrect passwords", async () => {
  const password = "a sufficiently long password";
  const stored = await hash(password, "ab".repeat(16));
  assert.match(stored, /^[0-9a-f]{32}:[0-9a-f]{128}$/);
  assert.equal(await verify(password, stored), true);
  assert.equal(await verify("incorrect password", stored), false);
  assert.notEqual(await hash(password), await hash(password));
});

test("missing and malformed stored hashes fail closed without throwing", async () => {
  for (const stored of [
    undefined,
    "",
    "malformed",
    "ab".repeat(16) + ":00",
    "ab".repeat(16) + ":" + "xx".repeat(64),
    "ab".repeat(16) + ":" + "00".repeat(64) + "\n",
    "ab".repeat(16) + ":" + "00".repeat(64) + ":extra",
  ]) {
    assert.equal(await verify("any password", stored), false);
  }
});
