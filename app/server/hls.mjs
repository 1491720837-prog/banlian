import { SourceError } from "./bilibili.mjs";
import { publicUrl } from "./sources.mjs";
const grants = new Map();
export function hlsGrant(input) {
  const url = publicUrl(input).href,
    now = Date.now();
  if (grants.size > 12000)
    for (const [key, v] of grants) if (v.expires < now) grants.delete(key);
  if (grants.size > 20000)
    throw new SourceError("播放连接过多，请稍后重试", 503);
  const key = crypto.randomUUID();
  grants.set(key, { url, expires: now + 10800000 });
  return `/api/hls/${key}`;
}
export function hlsSource(key) {
  const v = grants.get(key);
  if (!v || v.expires < Date.now())
    throw new SourceError("播放地址已过期，请重试", 410);
  return v.url;
}
export function rewriteHls(text, base, grant = hlsGrant) {
  if (!text.trimStart().startsWith("#EXTM3U"))
    throw new SourceError("视频播放清单无效");
  if (/#EXT-X-(?:SESSION-)?KEY:.*METHOD=(?!NONE(?:,|\s|$))/i.test(text))
    throw new SourceError("暂不支持加密的播放清单，请使用原站播放");
  const target = (path) => {
    const u = new URL(path, base);
    if (u.protocol === "http:" && /(^|\.)mgtv\.com$/.test(u.hostname))
      u.protocol = "https:";
    return grant(publicUrl(u.href).href);
  };
  return text
    .split(/\r?\n/)
    .map((line) =>
      line.startsWith("#")
        ? line.replace(/URI="([^"]+)"/g, (_m, u) => `URI="${target(u)}"`)
        : line.trim()
          ? target(line.trim())
          : line,
    )
    .join("\n");
}
export async function rewriteHlsAsync(text, base, grant) {
  const targets = [];
  const rewritten = rewriteHls(
    text,
    base,
    (url) => `__BANLIAN_MEDIA_${targets.push(url) - 1}__`,
  );
  const urls = await Promise.all(targets.map(grant));
  return rewritten.replace(
    /__BANLIAN_MEDIA_(\d+)__/g,
    (_m, index) => urls[Number(index)],
  );
}
