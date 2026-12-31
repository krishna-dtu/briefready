export const cloudMessages = {
  NOT_CONFIGURED: "The server has no Gemini API key configured.",
  AUTH: "Google rejected the API key or its permissions. Check the key and project access.",
  QUOTA:
    "Google's rate limit or usage quota was reached. Try again later or check the project's limits.",
  MODEL:
    "The Gemini model is unavailable to this project. Check model access or GEMINI_MODEL in the server settings.",
  REQUEST:
    "Google rejected the request configuration. Check the server settings and supported model.",
  PROVIDER: "Google's service returned an error. Try the review again later.",
  TIMEOUT: "The extra review did not finish within the time limit.",
  INVALID_OUTPUT:
    "Gemini returned a response that could not be safely matched to the original request.",
  NETWORK: "The server could not reach Gemini. Try again later.",
  BUSY: "Available Gemini models are busy or cooling down. Try again shortly.",
  CANCELLED: "The extra review was cancelled.",
} as const;

export type CloudCode = keyof typeof cloudMessages;

export function cloudMessage(code: unknown): string {
  return typeof code === "string" && Object.hasOwn(cloudMessages, code)
    ? cloudMessages[code as CloudCode]
    : "The additional review could not be completed.";
}
