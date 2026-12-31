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
const { getGeminiReview, DEFAULT_MODEL } = await import(
  "data:text/javascript;base64," +
    Buffer.from(outputFiles[0].contents).toString("base64")
);
const source =
  "Build a website with a contact page. We already use Stripe. Maybe add a product catalogue later.";
try {
  const result = await getGeminiReview(
    source,
    process.env.GEMINI_API_KEY.trim(),
    process.env.GEMINI_MODEL?.trim() || DEFAULT_MODEL,
  );
  const records = result.items;
  if (!records.length || !records.every((i) => source.includes(i.quote)))
    throw Error();
  console.log(
    "Live Gemini check passed.",
    result.model,
    result.usedFallback ? "(backup)" : "",
    records.length,
    "grounded excerpts received.",
  );
} catch (error) {
  const allowed = [
    "AUTH",
    "QUOTA",
    "MODEL",
    "REQUEST",
    "PROVIDER",
    "TIMEOUT",
    "INVALID_OUTPUT",
    "NETWORK",
  ];
  console.error(
    "Live Gemini check failed.",
    allowed.includes(error?.code) ? error.code : "NO_USABLE_EXCERPTS",
  );
  process.exitCode = 1;
}
