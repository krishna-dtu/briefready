import { handleAnalysis } from "../../../lib/endpoint";
export const runtime = "nodejs";
export function POST(request: Request) {
  return handleAnalysis(request, {
    GEMINI_API_KEY: process.env.GEMINI_API_KEY,
    GEMINI_MODEL: process.env.GEMINI_MODEL,
  });
}
