import test from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { app } from "../apps/api/src/server.js";
import { empty, type Ledger } from "../packages/shared/index.js";
test("registration, cookie authentication, validation, isolation and stale write protection", async () => {
  const users = new Map<
    string,
    { hash: string; data: Ledger; version: string }
  >();
  const server = app(
    {
      async register(email, hash, name) {
        users.set(email, { hash, data: empty(name), version: "0" });
        return email;
      },
      async find(email) {
        const row = users.get(email);
        return row ? { id: email, email, hash: row.hash } : null;
      },
      async read(id) {
        return users.get(id) || null;
      },
      async save(id, v, data) {
        const u = users.get(id)!;
        if (u.version !== v) return false;
        u.data = data;
        u.version = "1";
        return true;
      },
    },
    "x".repeat(50),
    "http://localhost:5173",
  );
  const a = request.agent(server),
    b = request.agent(server),
    url = "/api/v1/ledger",
    auth = "/api/v1/auth/";
  const user = {
    email: "test@example.org",
    name: "Alpha",
    password: "long test password",
  };
  await a.get(url).expect(401);
  await a
    .post(auth + "register")
    .send(user)
    .expect(201);
  await b
    .post(auth + "login")
    .send({ ...user, password: "wrong password" })
    .expect(401);
  await b
    .post(auth + "register")
    .send({ ...user, email: "second@example.org" })
    .expect(201);
  const data = empty("First");
  await a.put(url).send({ version: "0", data: {} }).expect(400);
  await a.put(url).send({ version: "0", data }).expect(200);
  await a.put(url).send({ version: "0", data }).expect(409);
  assert.equal((await b.get(url)).body.data.name, "Alpha");
  await a
    .post(auth + "logout")
    .send({})
    .expect(200);
  await a.get(url).expect(401);
  await a
    .post(auth + "login")
    .send(user)
    .expect(200);
  assert.equal((await a.get(url)).body.data.name, "First");

  // A corrupt persisted credential must be indistinguishable from a bad login.
  users.get(user.email)!.hash = "malformed";
  await a
    .post(auth + "login")
    .send(user)
    .expect(401, { error: "Incorrect email or password." });
});
test("reject cross-origin and unauthenticated writes at the API boundary", async () => {
  const store = {
    async register() {
      return "n";
    },
    async find() {
      return null;
    },
    async read() {
      return null;
    },
    async save() {
      return false;
    },
  };
  const api = request(app(store, "x".repeat(50), "https://finance.test"));
  await api
    .put("/api/v1/ledger")
    .set("Origin", "https://foreign.test")
    .send({})
    .expect(403);
  await api.put("/api/v1/ledger").send({}).expect(401);
  await api.get("/api/v1/health").expect(200);
});
