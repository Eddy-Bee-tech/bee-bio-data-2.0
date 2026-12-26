import type { Express, Request } from "express";
import { ENV } from "./env";

/**
 * The platform Maps proxy only accepts requests whose `origin` matches an allowed
 * project origin. A browser <script> tag does not send an `Origin` header, so the
 * browser loads the Maps JS bundle from our own API server instead. This route
 * forwards the request to the platform proxy using the page origin taken from the
 * incoming request (Origin, or the Referer's origin for classic script loads).
 */
const FORWARDED_PARAMS = ["callback", "loading", "v", "libraries", "language", "region", "solution"] as const;

function resolvePageOrigin(req: Request): string | null {
  const origin = req.headers.origin;
  if (typeof origin === "string" && origin && origin !== "null") return origin;
  const referer = req.headers.referer;
  if (typeof referer === "string") {
    try {
      return new URL(referer).origin;
    } catch {
      return null;
    }
  }
  return null;
}

export function registerMapsProxy(app: Express) {
  app.get("/api/maps/js", async (req, res) => {
    res.set("Access-Control-Allow-Origin", "*");
    if (!ENV.manusApiUrl || !ENV.mapsBrowserKey) {
      res.status(503).type("text/plain").send("Maps proxy not configured");
      return;
    }
    const pageOrigin = resolvePageOrigin(req);
    if (!pageOrigin) {
      res.status(400).type("text/plain").send("Missing page origin");
      return;
    }

    try {
      const upstream = new URL(`${ENV.manusApiUrl.replace(/\/+$/, "")}/v1/maps/proxy/maps/api/js`);
      upstream.searchParams.set("key", ENV.mapsBrowserKey);
      upstream.searchParams.set("origin", pageOrigin);
      for (const name of FORWARDED_PARAMS) {
        const value = req.query[name];
        if (typeof value === "string" && value) upstream.searchParams.set(name, value);
      }

      const upstreamRes = await fetch(upstream, {
        headers: { Origin: pageOrigin, Referer: `${pageOrigin}/` },
      });
      if (!upstreamRes.ok) {
        await upstreamRes.body?.cancel().catch(() => undefined);
        console.error("[MapsProxy] upstream failed", upstreamRes.status);
        res.status(502).type("text/plain").send("Maps backend error");
        return;
      }
      const body = await upstreamRes.text();
      res.set("Content-Type", "text/javascript; charset=UTF-8");
      res.set("Cache-Control", "public, max-age=1800");
      res.set("Cross-Origin-Resource-Policy", "cross-origin");
      res.send(body);
    } catch {
      console.error("[MapsProxy] request failed");
      res.status(502).type("text/plain").send("Maps proxy error");
    }
  });
}
