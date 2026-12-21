const allowed =
  /^\/(?:catalog|city-guide|me|businesses|guest-sessions|reservations|referrals|auth|media)(?:\/[a-zA-Z0-9_-]+)*$/;
export async function gateway(req, send = fetch) {
  const url = new URL(req.url),
    path = url.pathname.slice("/vsm-api".length);
  if (
    !url.pathname.startsWith("/vsm-api/") ||
    !allowed.test(path) ||
    !["GET", "POST", "PATCH", "DELETE"].includes(req.method)
  )
    return new Response(null, { status: 404 });
  if (req.headers.get("sec-fetch-site") === "cross-site")
    return new Response(null, { status: 403 });
  const headers = new Headers();
  for (const key of [
    "accept",
    "content-type",
    "authorization",
    "x-guest-token",
    "idempotency-key",
  ]) {
    const value = req.headers.get(key);
    if (value) headers.set(key, value);
  }
  try {
    const response = await send(
      "https://api.valeserraemar.com.br" + path + url.search,
      {
        method: req.method,
        headers,
        body: req.body,
        duplex: "half",
        redirect: "error",
        signal: AbortSignal.timeout(14500),
      },
    );
    return new Response(response.body, {
      status: response.status,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return Response.json(
      { error: "Serviço temporariamente indisponível" },
      { status: 502 },
    );
  }
}
