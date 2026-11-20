import ipaddr from "ipaddr.js";
import { SourceError, getMetadata } from "../server/bilibili.mjs";
import { mangoMetadata, mangoProgram, mangoVideoId } from "../server/mango.mjs";
import { digest } from "../shared/crypto.js";

export function publicUrl(input) {
  let u;
  try {
    u = new URL(input);
  } catch {
    throw new SourceError("请粘贴完整的 HTTPS 视频链接");
  }
  if (
    u.protocol !== "https:" ||
    u.username ||
    u.password ||
    u.port ||
    /(^localhost$|\.(local|localhost|internal|lan)$)/i.test(u.hostname)
  )
    throw new SourceError("仅支持公开的 HTTPS 链接");
  const host = u.hostname.replace(/^\[|\]$/g, "");
  if (ipaddr.isValid(host) && ipaddr.process(host).range() !== "unicast")
    throw new SourceError("不支持内网或本机地址");
  u.hash = "";
  return u;
}
export async function publicFetch(input, headers = {}, signal, redirects = 0) {
  const u = publicUrl(input);
  const r = await fetch(u, {
    headers,
    redirect: "manual",
    signal: signal || AbortSignal.timeout(20000),
  });
  if ([301, 302, 303, 307, 308].includes(r.status)) {
    const location = r.headers.get("location");
    await r.body?.cancel();
    if (!location || redirects >= 3) throw new SourceError("视频链接跳转过多");
    return publicFetch(
      new URL(location, u).href,
      headers,
      signal,
      redirects + 1,
    );
  }
  return r;
}
// Portable transport for the shared Mango adapter. Workers' outbound fetch
// cannot connect to private IPs; redirects and literal addresses are checked too.
export async function requestPublic(input, headers, signal) {
  const r = await publicFetch(input, headers, signal);
  return {
    statusCode: r.status,
    headers: Object.fromEntries(r.headers),
    destroy() {
      r.body?.cancel().catch(() => {});
    },
    async *[Symbol.asyncIterator]() {
      if (!r.body) return;
      const reader = r.body.getReader();
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          yield value;
        }
      } finally {
        await reader.cancel().catch(() => {});
        reader.releaseLock();
      }
    },
  };
}
export async function resolveSource(input) {
  if (typeof input !== "string" || input.length > 4096)
    throw new SourceError("请粘贴视频链接");
  const raw = input.match(/https?:\/\/[^\s<>"，。]+/i)?.[0];
  if (!raw && !/\bBV[0-9A-Za-z]{10}\b/.test(input))
    throw new SourceError("请粘贴视频链接或 BV 号");
  const u = raw ? publicUrl(raw) : null;
  if (
    !u ||
    ["bilibili.com", "www.bilibili.com", "m.bilibili.com", "b23.tv"].includes(
      u.hostname,
    )
  ) {
    const { _picture, ...v } = await getMetadata(input);
    return v;
  }
  if (/(^|\.)mgtv\.com$/.test(u.hostname)) {
    const id = mangoVideoId(u.href);
    if (id) {
      const { _picture, ...v } = await mangoMetadata(id);
      return v;
    }
    if (/^\/act\//.test(u.pathname)) {
      const v = await mangoProgram(u.href);
      if (v) return v;
    }
  }
  const direct = /\.(mp4|webm)$/i.test(u.pathname);
  if (direct) {
    const r = await publicFetch(u.href, { Range: "bytes=0-31" });
    const valid =
      [200, 206].includes(r.status) &&
      /^(video\/(mp4|webm)|application\/octet-stream)/i.test(
        r.headers.get("content-type") || "",
      );
    await r.body?.cancel();
    if (!valid)
      throw new SourceError("这个直链暂时无法读取，请检查链接是否已过期");
  }
  let name;
  try {
    name = decodeURIComponent(
      u.pathname.split("/").filter(Boolean).pop() || u.hostname,
    );
  } catch {
    name = u.hostname;
  }
  return {
    provider: direct ? "direct" : "web",
    sourceId: (await digest(u.href)).slice(0, 24),
    source: u.href,
    title: (direct ? name : u.hostname + " · 网页视频").slice(0, 300),
    author: u.hostname,
    duration: 0,
    cover: null,
  };
}
