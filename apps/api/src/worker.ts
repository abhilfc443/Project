import { empty, schema, write } from "../../../packages/shared/index.js";
declare const assets: Record<string, [string, string]>;
type File = { etag: string; json(): Promise<unknown> };
interface Env {
  BUCKET: {
    get(key: string): Promise<File | null>;
    put(
      key: string,
      value: string,
      opts: { onlyIf: { etagMatches: string } | { etagDoesNotMatch: string } },
    ): Promise<File | null>;
  };
}
const json = (data: unknown, status = 200) =>
  Response.json(data, {
    status,
    headers: { "cache-control": "private, no-store" },
  });
export default {
  async fetch(req: Request, env: Env) {
    const url = new URL(req.url),
      path = url.pathname;
    if (!path.startsWith("/api/")) {
      const item = assets[path.slice(1)] || assets["index.html"];
      if (!Array.isArray(item)) return new Response(null, { status: 404 });
      return new Response(
        Uint8Array.from(atob(item[1]), (c) => c.charCodeAt(0)),
        {
          headers: {
            "Content-Type": item[0],
            "X-Content-Type-Options": "nosniff",
            "Referrer-Policy": "no-referrer",
            "Cache-Control": "no-cache",
          },
        },
      );
    }
    if (path === "/api/v1/health") return json({ status: "ok", mode: "sites" });
    if (path !== "/api/v1/ledger") return json({ error: "Unknown route" }, 404);
    const owner = req.headers.get("oai-authenticated-user-id");
    if (!owner) return json({ error: "Sign in with ChatGPT." }, 401);
    if (!env.BUCKET)
      return json({ error: "Private storage is unavailable." }, 503);
    const key = "ledgers/" + encodeURIComponent(owner) + ".json";
    if (req.method === "GET") {
      const file = await env.BUCKET.get(key);
      return json({
        data: file ? schema.parse(await file.json()) : empty(),
        version: file?.etag || "",
      });
    }
    if (
      req.method !== "PUT" ||
      req.headers.get("origin") !== url.origin ||
      req.headers.get("content-type") !== "application/json"
    )
      return json({ error: "Invalid origin or format." }, 403);
    const text = await req.text();
    if (text.length > 6000000) return json({ error: "Ledger too large." }, 413);
    let raw;
    try {
      raw = JSON.parse(text);
    } catch {
      return json({ error: "Invalid data." }, 400);
    }
    const parsed = write.safeParse(raw);
    if (!parsed.success)
      return json({ error: "Check transaction details." }, 400);
    const { version, data } = parsed.data;
    const saved = await env.BUCKET.put(key, JSON.stringify(data), {
      onlyIf: version ? { etagMatches: version } : { etagDoesNotMatch: "*" },
    });
    return saved
      ? json({ data, version: saved.etag })
      : json({ error: "Newer changes exist. Refresh before editing." }, 409);
  },
};
