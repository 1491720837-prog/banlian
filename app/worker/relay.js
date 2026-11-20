import { SourceError } from "../server/bilibili.mjs";
import { publicUrl } from "./sources.js";
export function isMediaRoute(path) {
  return (
    path === "/api/resolve" ||
    path === "/api/direct" ||
    path === "/api/direct/playback" ||
    /^\/api\/(?:playback|stream|cover)\/BV[0-9A-Za-z]{10}$/.test(path) ||
    /^\/api\/mango\/(?:playback|cover)\/\d{1,14}$/.test(path) ||
    /^\/api\/hls\/[\w-]+$/.test(path)
  );
}
export async function forwardMedia(request, env) {
  const base = publicUrl(env.MEDIA_BACKEND_URL);
  const miaoda = env.MEDIA_BACKEND_MODE === "miaoda";
  const validKey = miaoda
    ? /^[\x21-\x7e]{16,2048}$/.test(env.MEDIA_BACKEND_KEY || "")
    : /^[a-f0-9]{64}$/.test(env.MEDIA_BACKEND_KEY || "");
  if ((!miaoda && base.pathname !== "/") || base.search || !validKey)
    throw new SourceError("视频后端配置不完整", 503);
  const source = new URL(request.url),
    url = new URL(
      (miaoda
        ? base.pathname.replace(/\/$/, "") +
          "/openapi/media" +
          source.pathname.slice(4)
        : source.pathname) + source.search,
      base,
    );
  if (url.origin === source.origin)
    throw new SourceError("视频后端不能指向自身", 503);
  if (!isMediaRoute(source.pathname))
    throw new SourceError("不支持这个视频接口", 404);
  const headers = new Headers({
    [miaoda ? "Authorization" : "X-Banlian-Relay-Key"]: miaoda
      ? "Bearer " + env.MEDIA_BACKEND_KEY
      : env.MEDIA_BACKEND_KEY,
  });
  for (const h of ["accept", "content-type", "range"])
    if (request.headers.has(h)) headers.set(h, request.headers.get(h));
  // Visitor login cookies, sync credentials and account identity never leave Sites.
  const upstream = await fetch(url, {
    method: request.method,
    headers,
    body: ["GET", "HEAD"].includes(request.method) ? undefined : request.body,
    redirect: "manual",
    signal: request.signal,
    duplex: "half",
  });
  if (upstream.status >= 300 && upstream.status < 400) {
    await upstream.body?.cancel();
    throw new SourceError("视频后端出现不支持的跳转", 502);
  }
  if (!upstream.ok && upstream.status !== 416) {
    let message = `视频后端请求失败（HTTP ${upstream.status}）`;
    if (/json/i.test(upstream.headers.get("content-type") || "")) {
      try {
        const data = await upstream.json();
        const error =
          typeof data.error === "string"
            ? data.error
            : data.error?.message || data.message;
        if (typeof error === "string") message = error.slice(0, 200);
      } catch {}
    } else await upstream.body?.cancel();
    return Response.json(
      { error: message },
      { status: upstream.status, headers: { "Cache-Control": "no-store" } },
    );
  }
  const output = new Headers({ "Cache-Control": "no-store" });
  for (const h of [
    "content-type",
    "content-length",
    "content-range",
    "accept-ranges",
  ])
    if (upstream.headers.has(h)) output.set(h, upstream.headers.get(h));
  return new Response(upstream.body, {
    status: upstream.status,
    headers: output,
  });
}
