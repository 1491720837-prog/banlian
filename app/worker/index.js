import { isMediaRoute, forwardMedia } from "./relay.js";
import { probeBilibili } from "./diagnostics.js";
import {
  getMetadata,
  resolveEmbed,
  getStream,
  invalidateStream,
  HEADERS,
  SourceError,
} from "../server/bilibili.mjs";
import {
  mangoMetadata,
  mangoStream,
  MANGO_HEADERS,
  readLimited,
} from "../server/mango.mjs";
import { emptyState, validateState } from "../server/model.mjs";
import { rewriteHls } from "../server/hls.mjs";
import {
  publicUrl,
  publicFetch,
  resolveSource,
  requestPublic,
} from "./sources.js";
import { loadRoom, saveRoom } from "./storage.js";
import { grant, source } from "./tokens.js";
import { digest } from "../shared/crypto.js";

function json(value, status = 200) {
  return Response.json(value, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}
async function body(request) {
  const reader = request.body?.getReader();
  if (!reader) throw new SourceError("缺少请求数据", 400);
  const chunks = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > 2097152) throw new SourceError("请求内容过大", 413);
      chunks.push(value);
    }
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const c of chunks) {
    bytes.set(c, offset);
    offset += c.length;
  }
  try {
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    throw new SourceError("请求格式不正确", 400);
  }
}
function range(request, headers) {
  const value = request.headers.get("range");
  if (value) {
    if (!/^bytes=\d*-\d*$/.test(value))
      throw new SourceError("不支持这个分段请求", 416);
    headers.Range = value;
  }
  return headers;
}
function media(response, image = false, directType) {
  if (![200, 206, 416].includes(response.status)) {
    response.body?.cancel();
    throw new SourceError("云端暂时无法读取视频源，请重试或使用原站", 502);
  }
  const type = response.headers.get("content-type") || "";
  if (image && !/^image\/(jpeg|png|webp)/i.test(type)) {
    response.body?.cancel();
    throw new SourceError("封面加载失败", 502);
  }
  const headers = new Headers({
    "Cache-Control": image ? "private,max-age=3600" : "no-store",
    "Content-Type": image
      ? type
      : directType ||
        (/^video\//i.test(type) ? type : "application/octet-stream"),
  });
  for (const h of ["content-length", "content-range", "accept-ranges"])
    if (response.headers.has(h)) headers.set(h, response.headers.get(h));
  return new Response(response.body, { status: response.status, headers });
}
async function api(request, env) {
  const u = new URL(request.url),
    p = u.pathname,
    method = request.method;
  const origin = request.headers.get("origin");
  if (!["GET", "HEAD"].includes(method) && origin && origin !== u.origin)
    return json({ error: "不允许跨站请求" }, 403);
  if (p === "/api/health" && method === "GET")
    return json({
      ok: true,
      runtime: "cloud",
      storage: !!env.BUCKET,
      version: "0.4.0-preview.7",
      mediaBackend: env.MEDIA_BACKEND_MODE || "builtin",
    });
  if (p === "/api/sync" && ["GET", "PUT"].includes(method)) {
    const key = request.headers.get("authorization")?.replace(/^Bearer /, "");
    if (!/^[a-f0-9]{32}$/.test(key || ""))
      return json({ error: "同步码不正确" }, 401);
    if (!env.BUCKET) throw new SourceError("云端同步存储尚未连接", 503);
    const owner = request.headers.get("oai-authenticated-user-id") || "local";
    const filename = "rooms/" + (await digest(owner + ":" + key)) + ".json";
    if (method === "GET") return json(await loadRoom(env.BUCKET, filename));
    const state = await body(request);
    if (!validateState(state))
      return json({ error: "同步数据格式不正确" }, 400);
    return json(await saveRoom(env.BUCKET, filename, state));
  }
  if (p === "/api/bilibili/embed" && method === "POST")
    return json(await resolveEmbed((await body(request)).url));
  if (env.MEDIA_BACKEND_URL && isMediaRoute(p))
    return forwardMedia(request, env);
  if (p === "/api/resolve" && method === "POST")
    return json(await resolveSource((await body(request)).url));
  if (p === "/api/direct/playback" && method === "POST") {
    const url = publicUrl((await body(request)).url);
    if (!/\.(mp4|webm)$/i.test(url.pathname))
      throw new SourceError("请使用 MP4 或 WebM 视频直链");
    return json({ url: "/api/direct?url=" + encodeURIComponent(url.href) });
  }
  if (p === "/api/direct" && method === "GET") {
    const url = publicUrl(u.searchParams.get("url"));
    if (!/\.(mp4|webm)$/i.test(url.pathname))
      throw new SourceError("不支持这个视频格式");
    const r = await publicFetch(url.href, range(request, {}), request.signal);
    if (
      r.status !== 416 &&
      !/^(video\/(mp4|webm)|application\/octet-stream)/i.test(
        r.headers.get("content-type") || "",
      )
    ) {
      await r.body?.cancel();
      throw new SourceError("视频源暂时不可播放");
    }
    return media(
      r,
      false,
      /\.webm$/i.test(url.pathname) ? "video/webm" : "video/mp4",
    );
  }
  const bili = p.match(/^\/api\/(playback|stream|cover)\/(BV[0-9A-Za-z]{10})$/);
  if (bili && method === "GET") {
    const [, action, bvid] = bili,
      page = Number(u.searchParams.get("p") || 1);
    const meta = await getMetadata({ bvid, page });
    if (action === "cover") {
      const url = publicUrl(meta._picture);
      if (!url.hostname.endsWith(".hdslb.com"))
        throw new SourceError("封面来源不受支持");
      return media(await publicFetch(url.href, HEADERS, request.signal), true);
    }
    let s = await getStream(bvid, page);
    if (action === "playback")
      return json({
        url: `/api/stream/${bvid}?p=${page}`,
        duration: s.duration,
        quality: s.quality,
      });
    const headers = range(request, { ...HEADERS });
    let r = await publicFetch(s.url, headers, request.signal);
    if ([403, 410].includes(r.status)) {
      await r.body?.cancel();
      invalidateStream(bvid, page);
      s = await getStream(bvid, page);
      r = await publicFetch(s.url, headers, request.signal);
    }
    return media(r, false, "video/mp4");
  }
  const mango = p.match(/^\/api\/mango\/(playback|cover)\/(\d{1,14})$/);
  if (mango && method === "GET") {
    const [, action, id] = mango;
    if (action === "playback") {
      const s = await mangoStream(id, u.searchParams.get("refresh") === "1");
      return json({
        url: await grant(s.url, env.MEDIA_KEY),
        type: "hls",
        duration: s.duration,
        quality: s.quality,
      });
    }
    const meta = await mangoMetadata(id),
      url = publicUrl(meta._picture);
    if (!/(^|\.)(hitv|mgtv)\.com$/.test(url.hostname))
      throw new SourceError("封面来源不受支持");
    return media(
      await publicFetch(url.href, MANGO_HEADERS, request.signal),
      true,
    );
  }
  const hls = p.match(/^\/api\/hls\/([\w-]+)$/);
  if (hls && method === "GET") {
    const url = await source(hls[1], env.MEDIA_KEY);
    const r = await publicFetch(
      url,
      range(request, { ...MANGO_HEADERS }),
      request.signal,
    );
    if (!r.ok && r.status !== 416) return media(r);
    if (
      /\.m3u8(?:[?#]|$)/i.test(url) ||
      /mpegurl/i.test(r.headers.get("content-type") || "")
    ) {
      const wrapper = {
        async *[Symbol.asyncIterator]() {
          for await (const v of r.body) yield v;
        },
        destroy() {
          r.body?.cancel().catch(() => {});
        },
      };
      const targets = [];
      const text = rewriteHls(await readLimited(wrapper), url, (target) => {
        const i = targets.push(target) - 1;
        return `__BANLIAN_MEDIA_${i}__`;
      });
      const tokens = await Promise.all(
        targets.map((target) => grant(target, env.MEDIA_KEY)),
      );
      return new Response(
        text.replace(/__BANLIAN_MEDIA_(\d+)__/g, (_m, i) => tokens[Number(i)]),
        {
          headers: {
            "Content-Type": "application/vnd.apple.mpegurl",
            "Cache-Control": "no-store",
          },
        },
      );
    }
    return media(r);
  }
  return null;
}
export default {
  async fetch(request, env, ctx) {
    try {
      let response;
      const path = new URL(request.url).pathname;
      if (
        path.startsWith("/api/playback/") &&
        request.headers.has("oai-authenticated-user-id") &&
        ctx?.waitUntil
      )
        ctx.waitUntil(
          probeBilibili(env).catch(() =>
            console.error("bilibili-connectivity", "probe-failed"),
          ),
        );
      if (path.startsWith("/api/")) {
        response = await api(request, env);
        if (!response) response = json({ error: "接口不存在" }, 404);
      } else {
        response = await env.ASSETS.fetch(request);
        if (
          response.status === 404 &&
          request.headers.get("accept")?.includes("text/html") &&
          ["GET", "HEAD"].includes(request.method)
        ) {
          const u = new URL(request.url);
          u.pathname = "/index.html";
          u.search = "";
          response = await env.ASSETS.fetch(new Request(u, request));
        }
      }
      const out = new Response(response.body, response);
      out.headers.set("X-Content-Type-Options", "nosniff");
      out.headers.set("Referrer-Policy", "same-origin");
      out.headers.set("X-Frame-Options", "SAMEORIGIN");
      return out;
    } catch (e) {
      // Log only the category, never signed source URLs, keys or room payloads.
      console.error(
        "banlian-api",
        e.name,
        e instanceof SourceError ? e.message : "upstream failure",
      );
      return json(
        {
          error:
            e instanceof SourceError ? e.message : "云端请求失败，请稍后重试",
        },
        e.status || 502,
      );
    }
  },
};
