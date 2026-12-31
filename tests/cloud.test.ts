import { it, expect, vi, afterEach } from "vitest";
import {
  parseResult,
  getCandidates,
  getGeminiReview,
  DEFAULT_MODEL,
} from "../lib/gemini";
import { POST } from "../app/api/analyze/route";

const message = "Build a website for our bakery.";
const items = [{ quote: "our bakery", kind: "Project" }];
const payload = (array: unknown) => ({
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
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});
it("drops invented quotes", () => {
  expect(
    parseResult(
      payload([...items, { quote: "free shipping", kind: "Scope" }]),
      message,
    ),
  ).toEqual(items);
  expect(() =>
    parseResult(payload([{ quote: "free shipping", kind: "Scope" }]), message),
  ).toThrow();
});
it("rejects extra fields or unsupported types", () => {
  expect(() =>
    parseResult(payload([{ ...items[0], status: "Confirmed" }]), message),
  ).toThrow();
  expect(() =>
    parseResult(payload([{ ...items[0], kind: "Arbitrary" }]), message),
  ).toThrow();
});
it("retries malformed output once", async () => {
  const send = vi
    .fn()
    .mockResolvedValueOnce(Response.json({}))
    .mockResolvedValueOnce(Response.json(payload(items)));
  expect(await getCandidates(message, "test", "test", send)).toEqual(items);
  expect(send).toHaveBeenCalledTimes(2);
});
it("does not retry quota failures", async () => {
  const send = vi.fn().mockResolvedValue(new Response(null, { status: 429 }));
  await expect(getCandidates(message, "test", "test", send)).rejects.toThrow();
  expect(send).toHaveBeenCalledTimes(1);
});
it("stops on network timeout", async () => {
  const send = vi.fn(
    (_url: unknown, init: RequestInit = {}) =>
      new Promise<Response>((_, reject) => {
        init.signal?.addEventListener("abort", () =>
          reject(new Error("timeout")),
        );
      }),
  );
  await expect(
    getCandidates(message, "test", "test", send, 20),
  ).rejects.toThrow();
  expect(send.mock.calls.length).toBeLessThanOrEqual(2);
});
it("rejects malformed, oversize, non-consented and cross-site requests", async () => {
  for (const b of [
    { ...data, consent: false },
    { source: message },
    null,
    { ...data, source: "x".repeat(6001) },
    { ...data, extra: 2 },
  ]) {
    expect((await POST(request(b))).status).toBe(400);
  }
  expect(
    (await POST(request(data, { "content-type": "text/plain" }))).status,
  ).toBe(415);
  expect(
    (await POST(request(data, { "sec-fetch-site": "cross-site" }))).status,
  ).toBe(403);
  expect(
    (await POST(request(data, { "content-length": "99999" }))).status,
  ).toBe(413);
});
it("does not expose secrets or raw input in errors", async () => {
  vi.stubEnv("GEMINI_API_KEY", "");
  expect((await POST(request(data))).status).toBe(503);
  vi.stubEnv("GEMINI_API_KEY", "test-secret");
  const send = vi.fn().mockRejectedValue(new Error(message + "test-secret"));
  vi.stubGlobal("fetch", send);
  const r = await POST(request(data));
  expect(r.status).toBe(502);
  expect(await r.text()).not.toMatch(/bakery|test-secret/);
  expect(send).toHaveBeenCalledTimes(2);
});
it("returns only checked fields, asks for no storage and limits calls", async () => {
  vi.stubEnv("GEMINI_API_KEY", "test-secret");
  vi.stubEnv("GEMINI_MODEL", "");
  const send = vi
    .fn()
    .mockImplementation(() => Promise.resolve(Response.json(payload(items))));
  vi.stubGlobal("fetch", send);
  const r = await POST(request(data));
  expect(await r.json()).toEqual({
    items,
    model: DEFAULT_MODEL,
    usedFallback: false,
  });
  expect(r.headers.get("cache-control")).toBe("no-store");
  expect(JSON.parse(send.mock.calls[0][1].body)).toMatchObject({
    store: false,
    input: message,
  });
  let last = 0;
  for (let i = 0; i < 12; i++) last = (await POST(request(data))).status;
  expect(last).toBe(429);
});

it("tries Helium once when Flash is unavailable or has reached quota", async () => {
  for (const status of [404, 429, 503]) {
    const send = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status }))
      .mockResolvedValueOnce(Response.json(payload(items)));
    expect(
      await getCandidates(message, "test", "gemini-3.8-flash", send),
    ).toEqual(items);
    expect(send.mock.calls).toHaveLength(2);
    expect(JSON.parse(send.mock.calls[0][1].body)).toMatchObject({
      model: "gemini-3.8-flash",
      generation_config: { thinking_level: "low" },
    });
    expect(JSON.parse(send.mock.calls[1][1].body)).toMatchObject({
      model: "gemini-helium",
      generation_config: { thinking_level: "low" },
    });
  }
});

it("classifies key rejection without a second provider call", async () => {
  for (const status of [400, 401, 403]) {
    const send = vi.fn().mockResolvedValue(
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
      getCandidates(message, "key", "gemini-3.8-flash", send),
    ).rejects.toMatchObject({ code: "AUTH", upstreamStatus: status });
    expect(send).toHaveBeenCalledTimes(1);
  }
});

it("reports controlled reasons at the server boundary without leaking Google error messages", async () => {
  vi.stubEnv("GEMINI_API_KEY", "private-key");
  vi.stubEnv("GEMINI_MODEL", "test-model");
  const raw = "private-key " + message;
  for (const [status, code] of [
    [401, "AUTH"],
    [404, "MODEL"],
    [429, "QUOTA"],
    [400, "REQUEST"],
    [503, "PROVIDER"],
  ] as const) {
    // A fresh instance gets a fresh counter, separate from rate-limit tests.
    vi.resetModules();
    const { handleAnalysis } = await import("../lib/endpoint");
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockImplementation(() =>
          Promise.resolve(
            Response.json({ error: { message: raw } }, { status }),
          ),
        ),
    );
    const warning = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      const r = await handleAnalysis(request(data), {
        GEMINI_API_KEY: "private-key",
        GEMINI_MODEL: "test-model",
      });
      expect(r.status).toBe(502);
      expect(await r.json()).toEqual({
        error: "Use the browser result.",
        code,
      });
      expect(JSON.stringify(warning.mock.calls)).not.toMatch(
        /private-key|bakery/,
      );
      expect(warning).toHaveBeenCalledWith("[gemini]", code, status);
    } finally {
      warning.mockRestore();
    }
  }
});

it("uses Helium by default and reports actual backup model when either known model fails", async () => {
  expect(DEFAULT_MODEL).toBe("gemini-helium");
  for (const status of [404, 429, 503]) {
    const send = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status }))
      .mockResolvedValueOnce(
        Response.json({ ...payload(items), status: "completed" }),
      );
    expect(await getGeminiReview(message, "test", DEFAULT_MODEL, send)).toEqual(
      { items, model: "gemini-3.8-flash", usedFallback: true },
    );
    expect(send).toHaveBeenCalledTimes(2);
    expect(JSON.parse(send.mock.calls[0][1].body).model).toBe(DEFAULT_MODEL);
    expect(JSON.parse(send.mock.calls[1][1].body).model).toBe(
      "gemini-3.8-flash",
    );
  }
});
it("rejects a failed interaction even if it contains text", () => {
  expect(() =>
    parseResult({ ...payload(items), status: "failed" }, message),
  ).toThrow();
});
it("does not expose a custom model configuration in the response", async () => {
  const send = vi.fn().mockResolvedValue(Response.json(payload(items)));
  expect(await getGeminiReview(message, "key", "private-config", send)).toEqual(
    { items, model: "custom", usedFallback: false },
  );
});
it("reserves time for Flash when Helium times out", async () => {
  const send = vi
    .fn()
    .mockImplementationOnce(
      (_url, init) =>
        new Promise((_resolve, reject) =>
          init.signal.addEventListener(
            "abort",
            () => reject(Error("timeout")),
            { once: true },
          ),
        ),
    )
    .mockResolvedValueOnce(Response.json(payload(items)));
  expect(
    await getGeminiReview(message, "key", DEFAULT_MODEL, send, 160),
  ).toEqual({ items, model: "gemini-3.8-flash", usedFallback: true });
}, 3000);
