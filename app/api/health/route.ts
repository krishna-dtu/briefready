import { modelOrder } from "../../../lib/model-policy";
import packageInfo from "../../../package.json";
export const dynamic = "force-dynamic";
export function GET() {
  return Response.json(
    {
      ok: true,
      version: packageInfo.version,
      cloudAvailable: Boolean(process.env.GEMINI_API_KEY?.trim()),
      geminiModels: modelOrder(process.env.GEMINI_MODEL?.trim()).map(
        (model) => model.id,
      ),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
