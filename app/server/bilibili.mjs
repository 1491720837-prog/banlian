const API = "https://api.bilibili.com/";
const HEADERS = {
  "User-Agent": "Mozilla/5.0",
  Referer: "https://www.bilibili.com/",
};
export class SourceError extends Error {
  constructor(message, status = 422) {
    super(message);
    this.status = status;
  }
}
export function parseInput(input) {
  if (typeof input !== "string" || input.length > 4096)
    throw new SourceError("请粘贴 B 站视频链接或 BV 号");
  const match = input.match(/\bBV[0-9A-Za-z]{10}\b/);
  if (!match) throw new SourceError("没有找到 BV 号，请粘贴完整的视频分享链接");
  const page = Number(input.match(/[?&]p=(\d+)/)?.[1] || 1);
  if (!Number.isInteger(page) || page < 1 || page > 1000)
    throw new SourceError("分 P 编号不正确");
  return { bvid: match[0], page };
}
async function api(path, params) {
  const res = await fetch(API + path + "?" + new URLSearchParams(params), {
    headers: HEADERS,
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new SourceError("B 站暂时无法连接，请稍后重试", 502);
  const json = await res.json();
  if (json.code !== 0)
    throw new SourceError(
      json.code === -404
        ? "视频不存在或已下架"
        : `B 站暂时无法提供该视频（${json.code}），请稍后重试`,
    );
  return json.data;
}
export async function expandInput(input) {
  const short = String(input).match(/https?:\/\/b23\.tv\/[0-9A-Za-z]+/);
  if (!short) return parseInput(input);
  let url = new URL(short[0]);
  url.protocol = "https:";
  for (let i = 0; i < 5; i++) {
    if (
      ![
        "b23.tv",
        "www.bilibili.com",
        "bilibili.com",
        "m.bilibili.com",
      ].includes(url.hostname) ||
      url.port ||
      url.username ||
      url.password
    )
      throw new SourceError("这个分享链接跳转到了不支持的网站");
    if (url.pathname.startsWith("/video/BV")) return parseInput(url.href);
    const res = await fetch(url, {
      headers: HEADERS,
      redirect: "manual",
      signal: AbortSignal.timeout(10000),
    });
    await res.body?.cancel();
    const location = res.headers.get("location");
    if (!location || res.status < 300 || res.status > 399) break;
    url = new URL(location, url);
  }
  throw new SourceError("短链接解析失败，请在 B 站复制视频的完整链接");
}
const metadata = new Map();
export async function getMetadata(input) {
  const { bvid, page } =
    typeof input === "string"
      ? await expandInput(input)
      : parseInput(`${input.bvid}?p=${input.page || 1}`);
  const key = `${bvid}:${page}`;
  if (metadata.has(key) && metadata.get(key).expires > Date.now())
    return metadata.get(key).value;
  const v = await api("x/web-interface/view", { bvid });
  const part = v.pages?.[page - 1];
  if (!part) throw new SourceError("这个视频没有所选的分 P");
  const value = {
    bvid,
    page,
    cid: part.cid,
    title: page > 1 ? `${v.title} · ${part.part}` : v.title,
    author: v.owner?.name || "",
    duration: part.duration,
    source: `https://www.bilibili.com/video/${bvid}/?p=${page}`,
    cover: `/api/cover/${bvid}?p=${page}`,
  };
  const picture = new URL(v.pic);
  picture.protocol = "https:";
  metadata.set(key, {
    value: { ...value, _picture: picture.href },
    expires: Date.now() + 600000,
  });
  return { ...value, _picture: picture.href };
}
const streams = new Map();
export async function getStream(bvid, page) {
  const key = `${bvid}:${page}`,
    cached = streams.get(key);
  if (cached?.expires > Date.now()) return cached;
  const v = await getMetadata({ bvid, page });
  const p = await api("x/player/playurl", {
    bvid,
    cid: v.cid,
    qn: 32,
    fnval: 1,
    platform: "html5",
    high_quality: 1,
  });
  if (!p.durl?.length || p.durl.length !== 1 || p.format !== "mp4")
    throw new SourceError(
      "这个视频暂时无法直接播放。可以使用官方播放器，或稍后重试",
    );
  const url = new URL(p.durl[0].url);
  url.protocol = "https:";
  if (
    !url.hostname.endsWith(".bilivideo.com") &&
    !url.hostname.endsWith(".bilivideo.cn")
  )
    throw new SourceError("暂不支持这个视频的媒体地址");
  const entry = {
    url: url.href,
    expires: Date.now() + 45 * 60000,
    quality: p.quality,
    duration: p.timelength / 1000,
  };
  streams.set(key, entry);
  return entry;
}
export function invalidateStream(bvid, page) {
  streams.delete(`${bvid}:${page}`);
}
export { HEADERS };
