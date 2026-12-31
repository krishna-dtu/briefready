import { handleAnalysis } from "./lib/endpoint";
const files = ASSET_TABLE;
export default {
  async fetch(request, env) {
    const path = new URL(request.url).pathname;
    if (path === "/api/analyze" && request.method === "POST")
      return handleAnalysis(request, env);
    if (!["GET", "HEAD"].includes(request.method) || path === "/api/analyze")
      return new Response("Method not allowed", { status: 405 });
    if (path === "/api/health")
      return Response.json(
        { ok: true, cloudAvailable: !!env.GEMINI_API_KEY?.trim() },
        { headers: { "Cache-Control": "no-store" } },
      );
    if (!Object.hasOwn(files, path))
      return new Response("Page not found", { status: 404 });
    const [type, data] = files[path];
    const headers = {
      "Content-Type": type,
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
      "Cache-Control":
        path === "/" ? "no-cache" : "public, max-age=0, must-revalidate",
      "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
    };
    return new Response(
      request.method === "HEAD"
        ? null
        : type === "font/woff2"
          ? Uint8Array.from(atob(data), (v) => v.charCodeAt(0))
          : data,
      { headers },
    );
  },
};
