import packageInfo from "../../../package.json";
export const dynamic = "force-dynamic";
export function GET() {
  return Response.json(
    {
      ok: true,
      version: packageInfo.version,
      cloudAvailable: Boolean(process.env.GEMINI_API_KEY?.trim()),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
