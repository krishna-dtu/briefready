export const dynamic = "force-dynamic";
export function GET() {
  return Response.json(
    { ok: true, cloudAvailable: Boolean(process.env.GEMINI_API_KEY?.trim()) },
    { headers: { "Cache-Control": "no-store" } },
  );
}
