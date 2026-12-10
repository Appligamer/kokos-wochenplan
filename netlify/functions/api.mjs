export default async (req, context) => {
  const backendUrl = Netlify.env.get("BACKEND_URL");
  const apiKey = Netlify.env.get("BACKEND_API_KEY");
  if (!backendUrl || !apiKey) {
    return new Response(JSON.stringify({ error: "Backend-Umgebungsvariablen fehlen in Netlify." }), {
      status: 500,
      headers: { "content-type": "application/json; charset=utf-8" }
    });
  }

  const incomingUrl = new URL(req.url);
  const targetUrl = backendUrl.replace(/\/+$/, "") + incomingUrl.pathname + incomingUrl.search;

  const headers = new Headers();
  headers.set("x-backend-key", apiKey);
  headers.set("x-client-proto", "https");
  const clientIp = context.ip || req.headers.get("x-nf-client-connection-ip") || "";
  if (clientIp) headers.set("x-client-ip", clientIp);

  const cookie = req.headers.get("cookie");
  if (cookie) headers.set("cookie", cookie);
  const ct = req.headers.get("content-type");
  if (ct) headers.set("content-type", ct);

  const hasBody = req.method !== "GET" && req.method !== "HEAD";
  const body = hasBody ? await req.arrayBuffer() : undefined;

  let upstream;
  try {
    upstream = await fetch(targetUrl, { method: req.method, headers, body });
  } catch (err) {
    return new Response(JSON.stringify({ error: "Heimserver aktuell nicht erreichbar." }), {
      status: 502,
      headers: { "content-type": "application/json; charset=utf-8" }
    });
  }

  const outHeaders = new Headers();
  const resCt = upstream.headers.get("content-type");
  if (resCt) outHeaders.set("content-type", resCt);
  outHeaders.set("cache-control", "no-store");

  if (typeof upstream.headers.getSetCookie === "function") {
    for (const c of upstream.headers.getSetCookie()) outHeaders.append("set-cookie", c);
  } else {
    const sc = upstream.headers.get("set-cookie");
    if (sc) outHeaders.set("set-cookie", sc);
  }

  return new Response(upstream.body, {
    status: upstream.status,
    headers: outHeaders
  });
};

export const config = {
  path: "/api/*"
};
