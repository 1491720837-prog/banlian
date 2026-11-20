import { createHash } from "node:crypto";
import { lookup } from "node:dns/promises";
import https from "node:https";
import { Readable } from "node:stream";
import { getSourceTransport } from "./transport.mjs";
import ipaddr from "ipaddr.js";
import { SourceError, getMetadata } from "./bilibili.mjs";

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
export function classifySource(input) {
  if (typeof input !== "string" || input.length > 4096)
    throw new SourceError("请粘贴视频链接");
  const match = input.match(/https?:\/\/[^\s<>"，。]+/i);
  if (!match && /\bBV[0-9A-Za-z]{10}\b/.test(input))
    return { provider: "bilibili", input };
  if (!match) throw new SourceError("请粘贴视频链接或 BV 号");
  const u = publicUrl(match[0]);
  if (
    ["bilibili.com", "www.bilibili.com", "m.bilibili.com", "b23.tv"].includes(
      u.hostname,
    )
  )
    return { provider: "bilibili", input };
  return {
    provider: /\.(mp4|webm)$/i.test(u.pathname) ? "direct" : "web",
    url: u.href,
  };
}
export async function requestPublic(
  input,
  headers = {},
  signal,
  redirects = 0,
) {
  const url = publicUrl(input);
  const addresses = await lookup(url.hostname, { all: true });
  if (
    !addresses.length ||
    addresses.some((a) => ipaddr.process(a.address).range() !== "unicast")
  )
    throw new SourceError("不支持内网或保留网络地址");
  const address = addresses[0];
  const transport = getSourceTransport();
  if (transport) {
    const r = await transport(url.href, {
      headers,
      signal,
      redirect: "manual",
    });
    if ([301, 302, 303, 307, 308].includes(r.status)) {
      const location = r.headers.get("location");
      await r.body?.cancel();
      if (!location || redirects >= 3)
        throw new SourceError("视频链接跳转次数过多");
      return requestPublic(
        new URL(location, url).href,
        headers,
        signal,
        redirects + 1,
      );
    }
    const stream = r.body ? Readable.fromWeb(r.body) : Readable.from([]);
    stream.statusCode = r.status;
    stream.headers = Object.fromEntries(r.headers);
    return stream;
  }
  const response = await new Promise((resolve, reject) => {
    const req = https.request(
      url,
      {
        headers,
        signal,
        lookup: (_host, options, cb) =>
          options?.all
            ? cb(null, [address])
            : cb(null, address.address, address.family),
      },
      resolve,
    );
    const timer = setTimeout(
      () => req.destroy(new Error("连接视频源超时")),
      15000,
    );
    req.on("response", () => clearTimeout(timer));
    req.on("error", (e) => {
      clearTimeout(timer);
      reject(e);
    });
    req.end();
  });
  if ([301, 302, 303, 307, 308].includes(response.statusCode)) {
    const location = response.headers.location;
    response.destroy();
    if (!location || redirects >= 3)
      throw new SourceError("视频链接跳转次数过多");
    return requestPublic(
      new URL(location, url).href,
      headers,
      signal,
      redirects + 1,
    );
  }
  return response;
}
export async function resolveSource(input) {
  const source = classifySource(input);
  if (source.provider === "bilibili") {
    const { _picture, ...v } = await getMetadata(input);
    return v;
  }
  const u = new URL(source.url),
    sourceId = createHash("sha256").update(u.href).digest("hex").slice(0, 24);
  if (/(^|\.)mgtv\.com$/i.test(u.hostname)) {
    const { mangoVideoId, mangoMetadata, mangoProgram } =
      await import("./mango.mjs");
    const id = mangoVideoId(u.href);
    if (id) {
      const { _picture, ...v } = await mangoMetadata(id);
      return v;
    }
    if (/^\/act\//.test(u.pathname)) {
      const program = await mangoProgram(u.href);
      if (program) return program;
    }
  }
  if (source.provider === "direct") {
    const r = await requestPublic(u.href, { Range: "bytes=0-31" });
    const valid =
      [200, 206].includes(r.statusCode) &&
      /^(video\/(mp4|webm)|application\/octet-stream)/i.test(
        r.headers["content-type"] || "",
      );
    r.destroy();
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
    provider: source.provider,
    sourceId,
    source: u.href,
    title:
      source.provider === "direct"
        ? name.slice(0, 300)
        : u.hostname.endsWith("mgtv.com")
          ? "芒果 TV · 网页视频"
          : u.hostname + " · 网页视频",
    author: u.hostname,
    duration: 0,
    cover: null,
  };
}
