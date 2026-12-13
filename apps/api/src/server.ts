import express, { type ErrorRequestHandler } from "express";
import helmet from "helmet";
import cors from "cors";
import { rateLimit } from "express-rate-limit";
import { ZodError } from "zod";
import pino from "pino";
import { hash, verify, registration, credentials, sessions } from "./auth.js";
import type { Store } from "./store.js";
import { write, schema } from "../../../packages/shared/index.js";
const log = pino();
export function app(store: Store, secret: string, origin: string) {
  const server = express(),
    api = express.Router(),
    tokens = sessions(secret);
  server.use(
    helmet(),
    cors({ origin, credentials: true }),
    express.json({ limit: "8mb" }),
  );
  server.use("/api/v1", api);
  api.get("/health", (_, res) => {
    res.json({ status: "ok", mode: "express" });
  });
  api.use((req, res, next) => {
    res.set("Cache-Control", "no-store");
    if (
      req.method !== "GET" &&
      ((req.headers.origin && req.headers.origin !== origin) ||
        !req.is("application/json"))
    ) {
      res.status(403).json({ error: "Invalid request origin or format." });
      return;
    }
    next();
  });
  api.use(
    "/auth",
    rateLimit({
      windowMs: 900000,
      limit: 30,
      message: { error: "Please try again later." },
    }),
  );
  const cookie = {
    httpOnly: true,
    secure: origin.startsWith("https:"),
    sameSite: "strict" as const,
    path: "/api/v1",
  };
  api.post("/auth/logout", (_, res) => {
    res.clearCookie("session", cookie).json({ ok: true });
  });
  api.post(["/auth/register", "/auth/login"], async (req, res) => {
    const user = credentials.parse(req.body);
    const signup = req.path.endsWith("register");
    let id: string;
    if (signup) {
      const input = registration.parse(req.body);
      id = await store.register(
        input.email,
        await hash(input.password),
        input.name,
      );
    } else {
      const found = await store.find(user.email);
      if (!(await verify(user.password, found?.hash)) || !found) {
        res.status(401).json({ error: "Incorrect email or password." });
        return;
      }
      id = found.id;
    }
    res
      .cookie("session", await tokens.issue(id), { ...cookie, maxAge: 7200000 })
      .status(signup ? 201 : 200)
      .json({ ok: true });
  });
  api.use(async (req, res, next) => {
    const id = await tokens.read(
      req.headers.cookie?.match(/(?:^|;\s*)session=([^;]+)/)?.[1] || "",
    );
    if (!id) {
      res.status(401).json({ error: "Sign in to continue." });
      return;
    }
    res.locals.owner = id;
    next();
  });
  api.get("/ledger", async (_, res) => {
    const row = await store.read(res.locals.owner);
    if (!row) {
      res.status(404).json({ error: "Account unavailable." });
      return;
    }
    res.json({ version: row.version, data: schema.parse(row.data) });
  });
  api.put("/ledger", async (req, res) => {
    const { version, data } = write.parse(req.body);
    if (!(await store.save(res.locals.owner, version, data))) {
      res
        .status(409)
        .json({ error: "The ledger changed. Refresh before editing." });
      return;
    }
    res.json({ version: String(Number(version) + 1), data });
  });
  const error: ErrorRequestHandler = (err, _req, res, _next) => {
    const status =
      err instanceof ZodError || err.status === 400
        ? 400
        : err.code === 11000
          ? 409
          : err.status === 413
            ? 413
            : 500;
    if (status === 500) log.error({ status }, "API failure");
    res
      .status(status)
      .json({
        error:
          status === 409
            ? "Email unavailable."
            : status === 500
              ? "Service unavailable."
              : "Check your input.",
      });
  };
  server.use(error);
  return server;
}
