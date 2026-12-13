import { build } from "esbuild";
import { readFileSync, readdirSync } from "node:fs";
const assets = {};
const base = "apps/web/dist/";
for (const name of readdirSync(base, { recursive: true })) {
  const mime = {
    js: "text/javascript",
    css: "text/css",
    html: "text/html; charset=utf-8",
    woff2: "font/woff2",
  }[name.split(".").pop()];
  if (mime) assets[name] = [mime, readFileSync(base + name).toString("base64")];
}
await build({
  entryPoints: ["apps/api/src/worker.ts"],
  bundle: true,
  format: "esm",
  minify: true,
  banner: { js: "const assets=" + JSON.stringify(assets) + ";" },
  outfile: "dist/server/index.js",
});
