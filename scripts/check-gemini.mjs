// Explicit, opt-in, server-side check. Only this synthetic example is sent.
import { build } from "esbuild";
import { existsSync } from "node:fs";
if (existsSync(".env.local")) process.loadEnvFile(".env.local");
if (!process.env.GEMINI_API_KEY?.trim()) {
  console.error(
    "Live check skipped. Set GEMINI_API_KEY in the server environment or .env.local first.",
  );
  process.exit(2);
}
const { outputFiles } = await build({
  entryPoints: ["lib/gemini.ts"],
  platform: "node",
  bundle: true,
  write: false,
  format: "esm",
});
const { getCandidates } = await import(
  "data:text/javascript;base64," +
    Buffer.from(outputFiles[0].contents).toString("base64")
);
const source =
  "Build a website with a contact page. We already use Stripe. Maybe add a product catalogue later.";
try {
  const records = await getCandidates(
    source,
    process.env.GEMINI_API_KEY.trim(),
    process.env.GEMINI_MODEL?.trim() || "gemini-3.8-flash",
  );
  if (!records.length || !records.every((i) => source.includes(i.quote)))
    throw Error();
  console.log(
    "Live Gemini check passed.",
    records.length,
    "grounded excerpts received.",
  );
} catch {
  console.error(
    "Live Gemini check failed. Check the server key, model access, connectivity and quota.",
  );
  process.exitCode = 1;
}
