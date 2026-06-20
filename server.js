import http from "http";
import { getLocationContext } from "./index.js";
import * as cache from "./src/cache.js";

const PORT = process.env.PORT ?? 3000;

function send(res, status, data) {
  const body = JSON.stringify(data, null, 2);
  res.writeHead(status, {
    "Content-Type":  "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body),
  });
  res.end(body);
}

async function handleContext(req, res) {
  const url    = new URL(req.url, `http://localhost:${PORT}`);
  const zipRaw = url.searchParams.get("zip") ?? "";
  const zips   = zipRaw.split(",").map((z) => z.trim()).filter(Boolean);

  // Single ZIP
  if (zips.length <= 1) {
    const zip = zips[0] ?? null;
    const cacheKey = zip ?? "ip_auto";

    const cached = cache.get(cacheKey);
    if (cached) {
      return send(res, 200, { ...cached, _cache: "HIT" });
    }

    const result = await getLocationContext(zip);
    if (!result.error) cache.set(cacheKey, result);
    return send(res, result.error ? 502 : 200, result);
  }

  // Multiple ZIPs — run in parallel, each with its own cache check
  const results = await Promise.all(
    zips.map(async (zip) => {
      const cached = cache.get(zip);
      if (cached) return { ...cached, _cache: "HIT" };
      const result = await getLocationContext(zip);
      if (!result.error) cache.set(zip, result);
      return result;
    })
  );

  return send(res, 200, results);
}

const server = http.createServer(async (req, res) => {
  if (req.method !== "GET") {
    return send(res, 405, { error: true, message: "Method not allowed" });
  }

  const path = new URL(req.url, `http://localhost:${PORT}`).pathname;

  try {
    if (path === "/context") return await handleContext(req, res);
    if (path === "/health")  return send(res, 200, { status: "ok", cache: cache.stats() });
    return send(res, 404, { error: true, message: `Unknown endpoint: ${path}` });
  } catch (err) {
    return send(res, 500, { error: true, message: err.message });
  }
});

server.listen(PORT, () => {
  console.log(`Location Context Tool — server running on http://localhost:${PORT}`);
  console.log(`  GET /context?zip=80203`);
  console.log(`  GET /context?zip=80203,10001,90210`);
  console.log(`  GET /health`);
});
