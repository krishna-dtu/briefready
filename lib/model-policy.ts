// Free-tier limits supplied for the BriefReady project (31 December 2026).
// Local caps reserve headroom for requests made elsewhere in the same project.
export const MODELS = [
  {
    id: "gemini-3.5-flash-lite",
    label: "Gemini 3.5 Flash Lite",
    thinking: "minimal",
    rpm: 12,
    tpm: 225_000,
    rpd: 450,
  },
  {
    id: "gemini-3.1-flash-lite",
    label: "Gemini 3.1 Flash Lite",
    thinking: "minimal",
    rpm: 12,
    tpm: 225_000,
    rpd: 450,
  },
  {
    id: "gemini-3.8-flash",
    label: "Gemini 3.8 Flash",
    thinking: "low",
    rpm: 4,
    tpm: 225_000,
    rpd: 18,
  },
  {
    id: "gemini-3.6-flash",
    label: "Gemini 3.6 Flash",
    thinking: "minimal",
    rpm: 4,
    tpm: 225_000,
    rpd: 18,
  },
] as const;

export type Model = (typeof MODELS)[number];
export type ModelId = Model["id"];
export const DEFAULT_MODEL = MODELS[0].id;
export const DEFAULT_SELECTION = "auto";
export const PROVIDER_BUDGET_MS = 18_000;
export const BROWSER_BUDGET_MS = 21_000;
export const MODEL_BUDGET_MS = 8_500;

export function modelOrder(selection = DEFAULT_SELECTION): Model[] {
  const chosen = MODELS.find((model) => model.id === selection.trim());
  // Stale Helium or other unsupported settings safely use the default pool.
  return chosen
    ? [chosen, ...MODELS.filter((model) => model.id !== chosen.id)]
    : [...MODELS];
}

export function modelLabel(id: unknown): string {
  return MODELS.find((model) => model.id === id)?.label ?? "Gemini";
}
