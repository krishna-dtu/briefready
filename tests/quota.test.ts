import { it, expect } from "vitest";
import { ModelQuota, estimatedInputTokens, quotaDay } from "../lib/quota";
import { MODELS } from "../lib/model-policy";
const start = Date.parse("2026-12-31T08:00:00Z");

it("uses Pacific midnight with daylight savings", () => {
  for (const boundary of ["2026-12-31T08:00:00Z", "2026-07-01T07:00:00Z"]) {
    const t = Date.parse(boundary);
    expect(quotaDay(t - 1)).not.toEqual(quotaDay(t));
    expect(quotaDay(t)).toEqual(quotaDay(t + 60_000));
  }
});
it("accounts for each model separately in a rolling minute", () => {
  const quota = new ModelQuota();
  for (const model of MODELS) {
    for (let i = 0; i < model.rpm; i++) {
      const pass = quota.reserve(model, 100, start);
      expect(pass.ok).toBe(true);
      if (pass.ok) pass.release();
    }
    expect(quota.reserve(model, 100, start + 59_999)).toMatchObject({
      ok: false,
      code: "QUOTA",
    });
    expect(quota.reserve(model, 100, start + 60_000).ok).toBe(true);
  }
});
it("protects the estimated input token budget without spending quota on a refusal", () => {
  const quota = new ModelQuota(),
    model = MODELS[0];
  expect(estimatedInputTokens("हिन्दी")).toBeGreaterThan(1024 + 6);
  expect(quota.reserve(model, model.tpm + 1, start)).toMatchObject({
    ok: false,
    code: "QUOTA",
  });
  const pass = quota.reserve(model, model.tpm, start);
  expect(pass.ok).toBe(true);
  if (pass.ok) pass.release();
  expect(quota.reserve(model, 1, start + 1)).toMatchObject({
    ok: false,
    code: "QUOTA",
  });
  expect(quota.reserve(model, 1, start + 60_000).ok).toBe(true);
});
it.each(MODELS)(
  "honours $id daily cap and resets on the next Pacific day",
  (model) => {
    const quota = new ModelQuota();
    for (let i = 0; i < model.rpd; i++) {
      const pass = quota.reserve(model, 100, start + i * 60_000);
      expect(pass.ok).toBe(true);
      if (pass.ok) pass.release();
    }
    expect(quota.reserve(model, 100, start + model.rpd * 60_000)).toMatchObject(
      { ok: false, code: "QUOTA" },
    );
    expect(quota.reserve(model, 100, start + 24 * 60 * 60_000).ok).toBe(true);
  },
);
it("limits simultaneous requests and releases a permit only once", () => {
  const quota = new ModelQuota(),
    model = MODELS[0];
  const passes = Array.from({ length: 3 }, () =>
    quota.reserve(model, 100, start),
  );
  expect(passes.every((p) => p.ok)).toBe(true);
  expect(quota.reserve(model, 100, start)).toMatchObject({
    ok: false,
    code: "BUSY",
  });
  const p = passes[0];
  if (p.ok) {
    p.release();
    p.release();
  }
  expect(quota.reserve(model, 100, start).ok).toBe(true);
  expect(quota.reserve(model, 100, start)).toMatchObject({
    ok: false,
    code: "BUSY",
  });
});
