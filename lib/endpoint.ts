import { z } from "zod";
import { problem, LIMIT } from "./review";
import { GeminiError, getGeminiReview } from "./gemini";
import { DEFAULT_SELECTION } from "./model-policy";

const requestSchema = z
  .object({ source: z.string().min(1).max(LIMIT), consent: z.literal(true) })
  .strict();
const response = (body: object, status = 200) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
// Limit simultaneous reviews; the provider router accounts for each model separately.
let activeReviews = 0;
async function readBody(r: Request) {
  if (!r.body) return null;
  const reader = r.body.getReader();
  let received = 0;
  const text = new TextDecoder();
  let raw = "";
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    received += value.byteLength;
    if (received > 40000) {
      await reader.cancel();
      throw new Error("Oversized");
    }
    raw += text.decode(value, { stream: true });
  }
  return JSON.parse(raw + text.decode());
}
export async function handleAnalysis(
  r: Request,
  env: { GEMINI_API_KEY?: string; GEMINI_MODEL?: string },
) {
  if (
    r.headers.get("content-type")?.split(";")[0].trim() !== "application/json"
  )
    return response({ error: "Expected JSON" }, 415);
  if (r.headers.get("sec-fetch-site") === "cross-site")
    return response({ error: "Cross-site request declined" }, 403);
  if (Number(r.headers.get("content-length")) > 40000)
    return response({ error: "Request too large" }, 413);
  const body = requestSchema.safeParse(await readBody(r).catch(() => null));
  if (!body.success || problem(body.data.source))
    return response({ error: "Check your request and consent." }, 400);
  const key = env.GEMINI_API_KEY?.trim();
  if (!key)
    return response(
      {
        error: "Use browser review on this deployment.",
        code: "NOT_CONFIGURED",
      },
      503,
    );
  if (activeReviews >= 6)
    return response({ error: "Cloud review is busy.", code: "BUSY" }, 429);
  activeReviews++;
  try {
    const result = await getGeminiReview(
      body.data.source,
      key,
      env.GEMINI_MODEL?.trim() || DEFAULT_SELECTION,
      fetch,
      undefined,
      { signal: r.signal },
    );
    return response(result);
  } catch (error) {
    const failure =
      error instanceof GeminiError ? error : new GeminiError("PROVIDER");
    if (failure.code === "CANCELLED")
      return response({ error: "Review cancelled.", code: "CANCELLED" }, 499);
    console.warn(
      "[gemini]",
      failure.code,
      failure.upstreamStatus ?? "no upstream status",
    );
    return response(
      { error: "Use the browser result.", code: failure.code },
      failure.code === "QUOTA" || failure.code === "BUSY" ? 429 : 502,
    );
  } finally {
    activeReviews--;
  }
}
