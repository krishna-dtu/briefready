// An explicit smoke test using synthetic text. No API key needed.
import packageInfo from "../package.json" with { type: "json" };
const source =
  "Build a website with a contact page. We already use Stripe. Maybe add a product catalogue later.";
try {
  const supplied = new URL(process.argv[2]);
  if (
    !["http:", "https:"].includes(supplied.protocol) ||
    supplied.username ||
    supplied.password
  )
    throw Error("INVALID_URL");
  const origin = supplied.origin;
  const health = await fetch(origin + "/api/health", {
    signal: AbortSignal.timeout(90000),
    redirect: "error",
  });
  if (!health.ok) throw Error("HEALTH_UNAVAILABLE");
  const state = await health.json();
  if (state.version !== packageInfo.version) throw Error("WRONG_BUILD");
  if (!state.cloudAvailable) throw Error("KEY_NOT_CONFIGURED");
  console.log("Health check passed. Sending a fictional request.");
  const response = await fetch(origin + "/api/analyze", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ source, consent: true }),
    signal: AbortSignal.timeout(30000),
    redirect: "error",
  });
  const data = await response.json();
  const codes = [
    "AUTH",
    "QUOTA",
    "MODEL",
    "REQUEST",
    "PROVIDER",
    "TIMEOUT",
    "INVALID_OUTPUT",
    "NETWORK",
    "BUSY",
    "NOT_CONFIGURED",
  ];
  if (!response.ok)
    throw Error(codes.includes(data.code) ? data.code : "ANALYSIS_FAILED");
  if (
    ![
      "gemini-3.5-flash-lite",
      "gemini-3.1-flash-lite",
      "gemini-3.8-flash",
      "gemini-3.6-flash",
    ].includes(data.model) ||
    typeof data.usedFallback !== "boolean" ||
    !Array.isArray(data.items) ||
    !data.items.length ||
    !data.items.every(
      (i) =>
        typeof i.quote === "string" &&
        i.quote.trim() &&
        source.includes(i.quote),
    )
  )
    throw Error("NO_USABLE_EXCERPTS");
  console.log(
    "Deployment Gemini check passed.",
    data.model,
    data.usedFallback ? "(backup model)" : "",
    data.items.length,
    "grounded excerpts.",
  );
} catch (error) {
  const safe = [
    "INVALID_URL",
    "HEALTH_UNAVAILABLE",
    "WRONG_BUILD",
    "KEY_NOT_CONFIGURED",
    "AUTH",
    "QUOTA",
    "MODEL",
    "REQUEST",
    "PROVIDER",
    "TIMEOUT",
    "INVALID_OUTPUT",
    "NETWORK",
    "BUSY",
    "NOT_CONFIGURED",
    "ANALYSIS_FAILED",
    "NO_USABLE_EXCERPTS",
  ];
  console.error(
    "Deployment check failed.",
    safe.includes(error?.message)
      ? error.message
      : "Could not reach the deployment. Use npm run check:deployment -- https://your-app.onrender.com",
  );
  process.exitCode = 1;
}
