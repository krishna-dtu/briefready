// Optional, self-contained Worker target for the hosted edition.
// Next.js still uses the same app components and analysis endpoint.
import { build } from "esbuild";
import { readFile, writeFile, readdir, mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import assert from "node:assert/strict";
const bundle = async (contents, options = {}) =>
  (
    await build({
      stdin: { contents, loader: "tsx", resolveDir: process.cwd() },
      format: "esm",
      bundle: true,
      write: false,
      target: "es2022",
      minify: true,
      jsx: "automatic",
      define: { "process.env.NODE_ENV": '"production"' },
      ...options,
    })
  ).outputFiles[0].text;
const assets = {};
const route = (path, mime, content) => {
  assets[path] = [mime, content];
};
const js = await bundle(
  'import Page from "./app/page"; import {createRoot} from "react-dom/client"; createRoot(document.getElementById("root")).render(<Page/>);',
);
route("/editor.js", "application/javascript; charset=utf-8", js);
route("/icon.svg", "image/svg+xml", await readFile("app/icon.svg", "utf8"));
let css = "";
for (const [family, file, style] of [
  ["DM Sans Variable", "dm-sans/files/dm-sans-latin-wght-normal", "normal"],
  [
    "Source Serif 4 Variable",
    "source-serif-4/files/source-serif-4-latin-standard-normal",
    "normal",
  ],
  [
    "Source Serif 4 Variable",
    "source-serif-4/files/source-serif-4-latin-standard-italic",
    "italic",
  ],
  [
    "Noto Sans Devanagari Variable",
    "noto-sans-devanagari/files/noto-sans-devanagari-devanagari-wght-normal",
    "normal",
  ],
]) {
  const name = "/" + file.split("/").pop() + ".woff2";
  route(
    name,
    "font/woff2",
    (
      await readFile("node_modules/@fontsource-variable/" + file + ".woff2")
    ).toString("base64"),
  );
  css +=
    '@font-face{font-family:"' +
    family +
    '";src:url(' +
    name +
    ') format("woff2");font-weight:200 900;font-style:' +
    style +
    ";font-display:swap}\n";
}
route(
  "/styles.css",
  "text/css; charset=utf-8",
  css + (await readFile("app/globals.css", "utf8")),
);
let licenses = "";
for (const file of (await readdir("docs/licenses")).sort())
  licenses +=
    file + "\n" + (await readFile("docs/licenses/" + file, "utf8")) + "\n";
route("/licenses.txt", "text/plain; charset=utf-8", licenses);
route(
  "/",
  "text/html; charset=utf-8",
  '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="description" content="Check a client request, agree on a scope and prepare a project brief."><title>BriefReady — Project brief editor</title><link rel="icon" href="/icon.svg"><link rel="stylesheet" href="/styles.css"><link rel="license" href="/licenses.txt"><script type="module" src="/editor.js"></script></head><body><div id="root"><main class="start"><h1>BriefReady</h1><p>Opening the editor…</p><noscript>Enable JavaScript to review requests in your browser.</noscript></main></div></body></html>',
);
const wrapper = await readFile("scripts/worker-entry.js", "utf8");
const compiled = await bundle(wrapper, {
  define: { ASSET_TABLE: JSON.stringify(assets) },
  platform: "neutral",
  conditions: ["worker", "browser", "import"],
});
const dir = resolve(".worker");
await mkdir(dir, { recursive: true });
await writeFile(dir + "/index.js", compiled);
const worker = (
  await import(
    "data:text/javascript;base64," + Buffer.from(compiled).toString("base64")
  )
).default;
const call = (path, init) =>
  worker.fetch(new Request("https://test.invalid" + path, init), {});
assert.equal((await call("/")).status, 200);
assert.equal((await call("/missing")).status, 404);
assert.equal((await call("/api/analysis")).status, 404);
assert.equal((await call("/api/analyze")).status, 405);
assert.equal(
  (
    await call("/api/analyze", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ source: "Build a site.", consent: true }),
    })
  ).status,
  503,
);
assert.deepEqual(await (await call("/api/health")).json(), {
  ok: true,
  cloudAvailable: false,
});
for (const path of Object.keys(assets)) {
  const r = await call(path);
  assert.equal(r.status, 200);
  assert.equal(r.headers.get("content-type"), assets[path][0]);
  assert.ok((await r.arrayBuffer()).byteLength > 80);
}
console.log(
  "Worker verified, " +
    Object.keys(assets).length +
    " embedded assets. Output in .worker/index.js",
);
