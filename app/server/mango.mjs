import { digest, base64url } from "../shared/crypto.js";
import { requestPublic, publicUrl } from "./sources.mjs";
import { SourceError } from "./bilibili.mjs";
export const MANGO_HEADERS = {
  Referer: "https://www.mgtv.com/",
  "User-Agent": "Mozilla/5.0",
};
export async function readLimited(stream, maximum = 1048576) {
  const chunks = [];
  let size = 0;
  for await (const chunk of stream) {
    size += chunk.length;
    if (size > maximum) {
      stream.destroy();
      throw new SourceError("来源响应过大，暂时无法读取", 502);
    }
    chunks.push(chunk);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.length;
  }
  return new TextDecoder().decode(bytes);
}
async function json(base, params = {}) {
  const url = new URL(base);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  const r = await requestPublic(url.href, MANGO_HEADERS);
  const text = await readLimited(r);
  let body;
  try {
    body = JSON.parse(text);
  } catch {
    throw new SourceError("芒果TV返回了暂不支持的数据", 502);
  }
  if (
    r.statusCode !== 200 ||
    (body.code !== undefined && ![0, 200].includes(Number(body.code)))
  )
    throw new SourceError("芒果TV暂时不能提供这个视频，请使用原站播放");
  return body.data ?? body;
}
export function mangoVideoId(input) {
  const u = publicUrl(input);
  if (!/(^|\.)mgtv\.com$/i.test(u.hostname)) return null;
  return u.pathname.match(/^\/[bv]\/(?:[^/]+\/)*(\d+)\.html$/)?.[1] || null;
}
const metadata = new Map();
async function videoApi(id) {
  if (!/^\d{1,14}$/.test(id)) throw new SourceError("芒果视频编号不正确");
  const tk2 = base64url(
    new TextEncoder().encode(
      `did=${crypto.randomUUID()}|pno=1030|ver=0.3.0301|clit=${Math.floor(Date.now() / 1000)}`,
    ),
  )
    .split("")
    .reverse()
    .join("");
  const data = await json("https://pcweb.api.mgtv.com/player/video", {
    tk2,
    video_id: id,
    type: "pch5",
  });
  return { tk2, data };
}
export async function mangoMetadata(id) {
  const cached = metadata.get(id);
  if (cached?.expires > Date.now()) return cached.value;
  const [{ data }, list] = await Promise.all([
    videoApi(id),
    json("https://pcweb.api.mgtv.com/variety/showlist", {
      video_id: id,
      _support: "10000000",
    }),
  ]);
  const row = list.list?.find((v) => String(v.video_id) === id);
  // Only positively identified public episodes are admitted to the in-app player.
  const publicEpisode = row && String(row.isvip) === "0";
  const source = row?.url
    ? new URL(row.url, "https://www.mgtv.com").href
    : `https://www.mgtv.com/b/${list.cur?.cid || "0"}/${id}.html`;
  const picture = row?.img || data.info?.thumb;
  const value = {
    provider: publicEpisode ? "mango" : "web",
    sourceId: (await digest("mango:" + id)).slice(0, 24),
    videoId: id,
    source,
    title:
      [data.info?.title, row?.t1].filter(Boolean).join(" · ").slice(0, 400) ||
      "芒果TV视频",
    author: "芒果TV",
    duration: publicEpisode ? Number(data.info?.duration) || 0 : 0,
    cover: picture ? `/api/mango/cover/${id}` : null,
    _picture: picture,
  };
  metadata.set(id, { value, expires: Date.now() + 300000 });
  return value;
}
export async function mangoProgram(input) {
  const response = await requestPublic(input, MANGO_HEADERS);
  if (response.statusCode !== 200) {
    response.destroy();
    throw new SourceError("节目专题页暂时无法读取");
  }
  const html = await readLimited(response);
  const collection = html.match(/\bcid\s*:\s*(\d{1,14})\b/)?.[1];
  if (!collection) return null;
  const list = await json("https://pcweb.api.mgtv.com/variety/showlist", {
    collection_id: collection,
    _support: "10000000",
  });
  const title = (html.match(/<title>([^<]+)<\/title>/i)?.[1] || "芒果TV节目")
    .replace(/\s*-\s*芒果TV.*$/, "")
    .trim();
  const choices = (list.list || [])
    .filter((v) => /^\d+$/.test(String(v.video_id)) && v.url)
    .map((v) => ({
      videoId: String(v.video_id),
      title: v.t1,
      date: v.t2,
      source: new URL(v.url, "https://www.mgtv.com").href,
      locked: String(v.isvip) !== "0",
    }));
  return { provider: "mango-program", title, source: input, choices };
}
const streams = new Map();
export async function mangoStream(id, refresh = false) {
  if (refresh) streams.delete(id);
  const cached = streams.get(id);
  if (cached?.expires > Date.now()) return cached;
  const info = await mangoMetadata(id);
  if (info.provider !== "mango")
    throw new SourceError("该期需要会员或暂未开放，请在芒果TV原站观看");
  const { tk2, data } = await videoApi(id);
  if (!data.atc?.pm2) throw new SourceError("芒果TV暂未提供公开播放地址");
  const result = await json("https://tinker.glb.mgtv.com/player/getSource", {
    _support: "10000000",
    tk2,
    pm2: data.atc.pm2,
    video_id: id,
    type: "pch5",
    auth_mode: "1",
    cxid: "",
    supportMse: "1",
    src: "intelmgtv",
    abroad: "10",
    allowedRC: "1",
  });
  const domain = result.stream_domain?.find((v) => /^https:\/\//.test(v));
  const format = result.stream?.find((v) => v.url);
  if (!domain || !format)
    throw new SourceError("芒果TV暂未提供可用的公开清晰度");
  const dispatch = await json(new URL(format.url, domain).href);
  const url = publicUrl(dispatch.info);
  const value = {
    url: url.href,
    duration: info.duration,
    quality: format.name || format.standardName || "自动",
    expires: Date.now() + 1200000,
  };
  streams.set(id, value);
  return value;
}
