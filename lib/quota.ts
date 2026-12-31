import type { Model, ModelId } from "./model-policy";
import type { CloudCode } from "./cloud-status";

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const MAX_ACTIVE_PER_MODEL = 3;
const pacific = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Los_Angeles",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
export function quotaDay(now: number): string {
  return pacific.format(now);
}

type Entry = { time: number; tokens: number };
type ModelState = {
  day: string;
  used: number;
  recent: Entry[];
  active: number;
  blockedDay?: string;
  cooldownUntil: number;
  cooldownCode?: "BUSY" | "QUOTA";
};
type Block = { ok: false; code: "QUOTA" | "BUSY" };
type Permit = { ok: true; release: () => void };

// Only timestamps, estimates and counters are retained, never prompts or keys.
// This is a conservative per-process estimate, not Google's global quota meter.
export class ModelQuota {
  private states = new Map<ModelId, ModelState>();
  private state(id: ModelId, now: number): ModelState {
    const day = quotaDay(now);
    let state = this.states.get(id);
    if (!state) {
      state = { day, used: 0, recent: [], active: 0, cooldownUntil: 0 };
      this.states.set(id, state);
    }
    if (state.day !== day) {
      state.day = day;
      state.used = 0;
      state.blockedDay = undefined;
    }
    state.recent = state.recent.filter((entry) => entry.time > now - MINUTE);
    return state;
  }

  reserve(model: Model, tokens: number, now = Date.now()): Block | Permit {
    const state = this.state(model.id, now);
    const minuteTokens = state.recent.reduce(
      (sum, entry) => sum + entry.tokens,
      0,
    );
    if (
      state.blockedDay === state.day ||
      state.used >= model.rpd ||
      state.recent.length >= model.rpm ||
      !Number.isFinite(tokens) ||
      tokens < 0 ||
      minuteTokens + tokens > model.tpm
    ) {
      return { ok: false, code: "QUOTA" };
    }
    if (state.cooldownUntil > now)
      return { ok: false, code: state.cooldownCode ?? "BUSY" };
    if (state.active >= MAX_ACTIVE_PER_MODEL)
      return { ok: false, code: "BUSY" };
    // Reserve before the network call. Failed attempts count locally too.
    state.used++;
    state.recent.push({ time: now, tokens });
    state.active++;
    let released = false;
    return {
      ok: true,
      release: () => {
        if (!released) {
          state.active = Math.max(0, state.active - 1);
          released = true;
        }
      },
    };
  }

  penalize(
    model: Model,
    code: CloudCode,
    retryMs = 0,
    daily = false,
    now = Date.now(),
  ) {
    const state = this.state(model.id, now);
    if (code === "QUOTA" && daily) state.blockedDay = state.day;
    const usual =
      code === "QUOTA"
        ? daily
          ? 0
          : MINUTE
        : code === "MODEL" || code === "REQUEST"
          ? 10 * MINUTE
          : code === "PROVIDER" ||
              code === "TIMEOUT" ||
              code === "NETWORK" ||
              code === "INVALID_OUTPUT"
            ? 30_000
            : 0;
    const until = now + Math.max(usual, Math.min(DAY, Math.max(0, retryMs)));
    if (until > state.cooldownUntil) {
      state.cooldownUntil = until;
      state.cooldownCode = code === "QUOTA" ? "QUOTA" : "BUSY";
    }
  }
}

export function estimatedInputTokens(body: string): number {
  // Conservative byte-based estimate with extra protocol overhead.
  // Google's tokenizer and project-wide usage remain authoritative.
  return Buffer.byteLength(body, "utf8") + 1024;
}
