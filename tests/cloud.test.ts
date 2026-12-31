import { it, expect, vi, beforeEach, afterEach } from "vitest";
import { parseResult, getGeminiReview } from "../lib/gemini";
import { DEFAULT_MODEL, MODELS, modelOrder } from "../lib/model-policy";
import { ModelQuota } from "../lib/quota";

const message = "Build a website for our bakery.";
const items = [{ quote: "our bakery", kind: "Project" }];
const payload = (array: unknown = items) => ({
  status: "completed",
  steps: [
    {
      type: "model_output",
      content: [{ type: "text", text: JSON.stringify({ items: array }) }],
    },
  ],
});
const request = (body: unknown, headers = {}) =>
  new Request("https://localhost/api/analyze", {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
const data = { source: message, consent: true };
const settings = () => ({ quota: new ModelQuota() });
const modelFrom = (call: unknown[]) =>
  JSON.parse((call[1] as RequestInit).body as string).model;
const ok = () => Response.json(payload());

let POST: typeof import("../app/api/analyze/route").POST;
beforeEach(async () => {
  vi.resetModules();
  POST = (await import("../app/api/analyze/route")).POST;
  vi.stubEnv("GEMINI_API_KEY", "");
  vi.stubEnv("GEMINI_MODEL", "auto");
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

it("drops invented quotes and rejects unsupported output", () => {
  expect(
    parseResult(
      payload([...items, { quote: "free shipping", kind: "Scope" }]),
      message,
    ),
  ).toEqual(items);
  expect(() =>
    parseResult(payload([{ quote: "free shipping", kind: "Scope" }]), message),
  ).toThrow();
  expect(() =>
    parseResult(payload([{ ...items[0], status: "Confirmed" }]), message),
  ).toThrow();
  expect(() =>
    parseResult(payload([{ ...items[0], kind: "Arbitrary" }]), message),
  ).toThrow();
  expect(() =>
    parseResult({ ...payload(), status: "failed" }, message),
  ).toThrow();
});
it("uses Flash Lite first, with minimal thinking and no retained interaction", async () => {
  const send = vi.fn().mockImplementation(ok);
  expect(
    await getGeminiReview(message, "key", "auto", send, 1000, settings()),
  ).toEqual({ items, model: DEFAULT_MODEL, usedFallback: false });
  expect(send).toHaveBeenCalledTimes(1);
  expect(JSON.parse(send.mock.calls[0][1].body)).toMatchObject({
    model: "gemini-3.5-flash-lite",
    store: false,
    input: message,
    generation_config: { thinking_level: "minimal", max_output_tokens: 3072 },
    response_format: { type: "text", mime_type: "application/json" },
  });
  expect(send.mock.calls[0][1].headers).toMatchObject({
    "x-goog-api-key": "key",
    "Api-Revision": "2026-05-20",
  });
});
it("normalises stale Helium or unsupported configuration to the free-tier pool", async () => {
  for (const selection of ["gemini-helium", "private-config", "", "auto"]) {
    expect(modelOrder(selection).map((m) => m.id)).toEqual(
      MODELS.map((m) => m.id),
    );
    const send = vi.fn().mockImplementation(ok);
    expect(
      await getGeminiReview(message, "key", selection, send, 1000, settings()),
    ).toEqual({ items, model: DEFAULT_MODEL, usedFallback: false });
  }
  expect(modelOrder("gemini-3.8-flash").map((m) => m.id)).toEqual([
    "gemini-3.8-flash",
    "gemini-3.5-flash-lite",
    "gemini-3.1-flash-lite",
    "gemini-3.6-flash",
  ]);
});
it.each([400, 404, 429, 503])(
  "uses the next Lite model on HTTP %s without waiting",
  async (status) => {
    const send = vi
      .fn()
      .mockResolvedValueOnce(Response.json({}, { status }))
      .mockImplementationOnce(ok);
    expect(
      await getGeminiReview(message, "key", "auto", send, 1000, settings()),
    ).toEqual({ items, model: "gemini-3.1-flash-lite", usedFallback: true });
    expect(send.mock.calls.map(modelFrom)).toEqual([
      "gemini-3.5-flash-lite",
      "gemini-3.1-flash-lite",
    ]);
  },
);
it("uses Flash as a third choice, with its supported low thinking", async () => {
  const send = vi
    .fn()
    .mockResolvedValueOnce(new Response(null, { status: 429 }))
    .mockResolvedValueOnce(new Response(null, { status: 503 }))
    .mockImplementationOnce(ok);
  expect(
    await getGeminiReview(message, "key", "auto", send, 1000, settings()),
  ).toEqual({ items, model: "gemini-3.8-flash", usedFallback: true });
  expect(
    JSON.parse(send.mock.calls[2][1].body).generation_config.thinking_level,
  ).toBe("low");
  expect(send).toHaveBeenCalledTimes(3);
});
it("tries all four only once and stops when all fail", async () => {
  const send = vi
    .fn()
    .mockImplementation(() =>
      Promise.resolve(new Response(null, { status: 503 })),
    );
  await expect(
    getGeminiReview(message, "key", "auto", send, 1000, settings()),
  ).rejects.toMatchObject({ code: "PROVIDER", upstreamStatus: 503 });
  expect(send.mock.calls.map(modelFrom)).toEqual(MODELS.map((m) => m.id));
});
it("moves to a fresh model after malformed or fabricated output", async () => {
  const send = vi
    .fn()
    .mockResolvedValueOnce(Response.json({}))
    .mockResolvedValueOnce(
      Response.json(payload([{ quote: "made up", kind: "Scope" }])),
    )
    .mockImplementationOnce(ok);
  expect(
    await getGeminiReview(message, "key", "auto", send, 1000, settings()),
  ).toMatchObject({ model: "gemini-3.8-flash", usedFallback: true });
});
it("reserves time for a second model when the first model times out", async () => {
  const send = vi
    .fn()
    .mockImplementationOnce(
      (_url, init) =>
        new Promise((_res, reject) =>
          init.signal.addEventListener(
            "abort",
            () => reject(Error("timeout")),
            { once: true },
          ),
        ),
    )
    .mockImplementationOnce(ok);
  expect(
    await getGeminiReview(message, "key", "auto", send, 180, settings()),
  ).toMatchObject({ model: "gemini-3.1-flash-lite", usedFallback: true });
  expect(send).toHaveBeenCalledTimes(2);
}, 3000);
it("stops immediately on client cancellation without contacting another model", async () => {
  const ctrl = new AbortController();
  const send = vi.fn().mockImplementation(
    (_url, init) =>
      new Promise((_resolve, reject) => {
        init.signal.addEventListener("abort", () => reject(Error("cancel")), {
          once: true,
        });
        ctrl.abort();
      }),
  );
  await expect(
    getGeminiReview(message, "key", "auto", send, 1000, {
      ...settings(),
      signal: ctrl.signal,
    }),
  ).rejects.toMatchObject({ code: "CANCELLED" });
  expect(send).toHaveBeenCalledTimes(1);
});
it("skips a model across repeated requests after a 429 and honours Retry-After", async () => {
  const opts = settings();
  const now = Date.now();
  const send = vi
    .fn()
    .mockResolvedValueOnce(
      new Response(null, { status: 429, headers: { "Retry-After": "120" } }),
    )
    .mockImplementation(ok);
  await getGeminiReview(message, "key", "auto", send, 1000, opts);
  expect(
    await getGeminiReview(message, "key", "auto", send, 1000, opts),
  ).toMatchObject({ model: "gemini-3.1-flash-lite", usedFallback: true });
  expect(send.mock.calls.map(modelFrom)).toEqual([
    DEFAULT_MODEL,
    "gemini-3.1-flash-lite",
    "gemini-3.1-flash-lite",
  ]);
  expect(opts.quota.reserve(MODELS[0], 100, now + 61_000)).toMatchObject({
    ok: false,
    code: "QUOTA",
  });
  expect(opts.quota.reserve(MODELS[0], 100, now + 121_000).ok).toBe(true);
});
it("blocks a provider daily quota until the Pacific date changes", async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-31T09:00:00Z"));
  const opts = settings();
  const send = vi
    .fn()
    .mockResolvedValueOnce(
      Response.json(
        {
          error: {
            details: [
              {
                violations: [
                  {
                    quotaId:
                      "GenerateRequestsPerDayPerProjectPerModel-FreeTier",
                  },
                ],
              },
            ],
          },
        },
        { status: 429 },
      ),
    )
    .mockImplementation(ok);
  await getGeminiReview(message, "key", "auto", send, 1000, opts);
  expect(
    opts.quota.reserve(MODELS[0], 100, Date.parse("2027-01-01T07:59:59Z")),
  ).toMatchObject({ ok: false, code: "QUOTA" });
  expect(
    opts.quota.reserve(MODELS[0], 100, Date.parse("2027-01-01T08:00:00Z")).ok,
  ).toBe(true);
});
it("skips a provider which failed recently, but can reuse it after the cooldown", async () => {
  const opts = settings();
  const now = Date.now();
  const send = vi
    .fn()
    .mockResolvedValueOnce(new Response(null, { status: 503 }))
    .mockImplementation(ok);
  await getGeminiReview(message, "key", "auto", send, 1000, opts);
  expect(
    await getGeminiReview(message, "key", "auto", send, 1000, opts),
  ).toMatchObject({ model: "gemini-3.1-flash-lite" });
  expect(opts.quota.reserve(MODELS[0], 100, now + 31_000).ok).toBe(true);
});
it("does not retry authentication failures", async () => {
  for (const status of [400, 401, 403]) {
    const send = vi
      .fn()
      .mockResolvedValue(
        Response.json(
          {
            error: {
              message: "private!",
              details: [{ reason: "API_KEY_INVALID" }],
            },
          },
          { status },
        ),
      );
    await expect(
      getGeminiReview(message, "key", "auto", send, 1000, settings()),
    ).rejects.toMatchObject({ code: "AUTH", upstreamStatus: status });
    expect(send).toHaveBeenCalledTimes(1);
  }
});
it("rejects malformed, oversize, non-consented and cross-site requests", async () => {
  for (const b of [
    { ...data, consent: false },
    { source: message },
    null,
    { ...data, source: "x".repeat(6001) },
    { ...data, extra: 2 },
  ])
    expect((await POST(request(b))).status).toBe(400);
  expect(
    (await POST(request(data, { "content-type": "text/plain" }))).status,
  ).toBe(415);
  expect(
    (await POST(request(data, { "sec-fetch-site": "cross-site" }))).status,
  ).toBe(403);
  expect(
    (await POST(request(data, { "content-length": "99999" }))).status,
  ).toBe(413);
  expect((await POST(request(data))).status).toBe(503);
});
it("returns only checked fields, respects all model minute caps and declines the next request", async () => {
  vi.stubEnv("GEMINI_API_KEY", "test-secret");
  const send = vi.fn().mockImplementation(ok);
  vi.stubGlobal("fetch", send);
  for (const model of MODELS) {
    for (let i = 0; i < model.rpm; i++) {
      const r = await POST(request(data));
      expect(r.status).toBe(200);
      expect(await r.json()).toEqual({
        items,
        model: model.id,
        usedFallback: model.id !== DEFAULT_MODEL,
      });
      expect(r.headers.get("cache-control")).toBe("no-store");
    }
  }
  const blocked = await POST(request(data));
  expect(blocked.status).toBe(429);
  expect(await blocked.json()).toMatchObject({ code: "QUOTA" });
  expect(send).toHaveBeenCalledTimes(32);
});
it.each([
  [401, "AUTH"],
  [404, "MODEL"],
  [429, "QUOTA"],
  [400, "REQUEST"],
  [503, "PROVIDER"],
] as const)(
  "reports safe error %s at the route boundary",
  async (status, code) => {
    vi.stubEnv("GEMINI_API_KEY", "private-key");
    vi.stubEnv("GEMINI_MODEL", "private-config");
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockImplementation(() =>
          Promise.resolve(
            Response.json(
              { error: { message: "private-key " + message } },
              { status },
            ),
          ),
        ),
    );
    const warning = vi.spyOn(console, "warn").mockImplementation(() => {});
    const r = await POST(request(data));
    expect(r.status).toBe(status === 429 ? 429 : 502);
    expect(await r.json()).toEqual({ error: "Use the browser result.", code });
    expect(JSON.stringify(warning.mock.calls)).not.toMatch(
      /private-key|bakery|private-config/,
    );
    expect(warning).toHaveBeenCalledWith("[gemini]", code, status);
  },
);
