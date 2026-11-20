import { relayAuth } from "./relay-auth.mjs";
import { fetchSource } from "./transport.mjs";
import express from "express";
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile, rename } from "node:fs/promises";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  getMetadata,
  resolveEmbed,
  getStream,
  invalidateStream,
  HEADERS,
  SourceError,
  anonymousVisitorStatus,
} from "./bilibili.mjs";
import { emptyState, mergeState, validateState } from "./model.mjs";
import { resolveSource, publicUrl, requestPublic } from "./sources.mjs";
import {
  mangoMetadata,
  mangoStream,
  MANGO_HEADERS,
  readLimited,
} from "./mango.mjs";
import { hlsGrant, hlsSource, rewriteHls, rewriteHlsAsync } from "./hls.mjs";
import {
  grant as encryptedGrant,
  source as encryptedSource,
} from "../shared/media-tokens.js";

export function createApp({
  dataDir = process.env.DATA_DIR || path.resolve("data"),
  mediaBackendKey = process.env.MEDIA_BACKEND_KEY,
  serveClient = true,
  mediaChunkBytes = 0,
  mediaEncryptionKey = process.env.MIAODA_MEDIA_KEY,
} = {}) {
  const app = express();
  app.disable("x-powered-by");
  app.use((req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "same-origin");
    res.setHeader("X-Frame-Options", "SAMEORIGIN");
    next();
  });
  app.use("/api", (req, res, next) => {
    res.setHeader("Cache-Control", "no-store");
    // Browsers may only mutate this service from the same origin.
    if (req.method !== "GET" && req.headers.origin) {
      try {
        if (new URL(req.headers.origin).host !== req.get("host"))
          return res.status(403).json({ error: "不允许跨站请求" });
      } catch {
        return res.status(403).json({ error: "不允许跨站请求" });
      }
    }
    next();
  });
  if (mediaBackendKey) app.use("/api", relayAuth(mediaBackendKey));
  app.use(express.json({ limit: "2mb" }));
  const limits = new Map();
  app.use("/api", (req, res, next) => {
    if (
      req.path.startsWith("/stream/") ||
      req.path.startsWith("/cover/") ||
      req.path.startsWith("/hls/")
    )
      return next();
    const key = req.socket.remoteAddress,
      now = Date.now();
    if (limits.size > 5000)
      for (const [key, value] of limits)
        if (now > value.until) limits.delete(key);
    let entry = limits.get(key);
    if (!entry || now > entry.until) {
      entry = { count: 0, until: now + 60000 };
      limits.set(key, entry);
    }
    if (++entry.count > 180)
      return res.status(429).json({ error: "操作太频繁，请稍后重试" });
    next();
  });
  app.get("/api/health", (_req, res) =>
    res.json({
      ok: true,
      runtime: "node-media",
      chunkBytes: mediaChunkBytes,
      portableGrants: !!mediaEncryptionKey,
      anonymousVisitor: anonymousVisitorStatus(),
    }),
  );
  app.get("/api/mango/playback/:id", async (req, res) => {
    const media = await mangoStream(req.params.id, req.query.refresh === "1");
    res.json({
      url: mediaEncryptionKey
        ? await encryptedGrant(media.url, mediaEncryptionKey)
        : hlsGrant(media.url),
      type: "hls",
      duration: media.duration,
      quality: media.quality,
    });
  });
  app.get("/api/mango/cover/:id", async (req, res) => {
    const meta = await mangoMetadata(req.params.id);
    const url = publicUrl(meta._picture);
    if (!/(^|\.)(hitv|mgtv)\.com$/.test(url.hostname))
      throw new SourceError("封面来源暂不支持");
    const upstream = await requestPublic(url.href, MANGO_HEADERS);
    if (
      upstream.statusCode !== 200 ||
      !/^image\/(jpeg|png|webp)/.test(upstream.headers["content-type"] || "")
    ) {
      upstream.destroy();
      throw new SourceError("封面加载失败");
    }
    res.setHeader("Content-Type", upstream.headers["content-type"]);
    res.setHeader("Cache-Control", "public,max-age=3600");
    await pipeline(upstream, res);
  });
  app.get("/api/hls/:token", async (req, res) => {
    const url = mediaEncryptionKey
        ? await encryptedSource(req.params.token, mediaEncryptionKey)
        : hlsSource(req.params.token),
      c = new AbortController();
    res.on("close", () => c.abort());
    const headers = { ...MANGO_HEADERS };
    if (req.headers.range) {
      if (!/^bytes=\d*-\d*$/.test(req.headers.range))
        return res.status(416).end();
      headers.Range = req.headers.range;
    }
    const upstream = await requestPublic(url, headers, c.signal);
    if (![200, 206, 416].includes(upstream.statusCode)) {
      upstream.destroy();
      throw new SourceError("视频分段读取失败，请重试", 502);
    }
    if (
      /\.m3u8(?:[?#]|$)/i.test(url) ||
      /mpegurl/i.test(upstream.headers["content-type"] || "")
    ) {
      const manifest = await readLimited(upstream);
      const text = mediaEncryptionKey
        ? await rewriteHlsAsync(manifest, url, (u) =>
            encryptedGrant(u, mediaEncryptionKey),
          )
        : rewriteHls(manifest, url);
      res.setHeader("Content-Type", "application/vnd.apple.mpegurl");
      return res.send(text);
    }
    res.status(upstream.statusCode);
    for (const h of ["content-length", "content-range", "accept-ranges"])
      if (upstream.headers[h]) res.setHeader(h, upstream.headers[h]);
    res.setHeader(
      "Content-Type",
      upstream.headers["content-type"]?.startsWith("video/")
        ? upstream.headers["content-type"]
        : "application/octet-stream",
    );
    res.setHeader("Content-Disposition", "inline");
    await pipeline(upstream, res);
  });
  app.post("/api/bilibili/embed", async (req, res) => {
    res.json(await resolveEmbed(req.body.url));
  });
  app.post("/api/resolve", async (req, res) => {
    res.json(await resolveSource(req.body.url));
  });
  app.post("/api/direct/playback", (req, res) => {
    const url = publicUrl(req.body.url);
    if (!/\.(mp4|webm)$/i.test(url.pathname))
      throw new SourceError("请使用 MP4 或 WebM 视频直链");
    res.json({ url: "/api/direct?url=" + encodeURIComponent(url.href) });
  });
  app.get("/api/direct", async (req, res) => {
    const url = publicUrl(req.query.url);
    if (!/\.(mp4|webm)$/i.test(url.pathname))
      throw new SourceError("不支持这个视频格式");
    const headers = {};
    if (req.headers.range) {
      if (!/^bytes=\d*-\d*$/.test(req.headers.range))
        return res.status(416).end();
      headers.Range = req.headers.range;
    }
    if (mediaChunkBytes > 0) {
      const match = headers.Range?.match(/^bytes=(\d+)-(\d*)$/);
      const start = match ? Number(match[1]) : 0;
      if (!headers.Range || match) headers.Range = `bytes=${start}-${Math.min(match?.[2] ? Number(match[2]) : Infinity,start+mediaChunkBytes-1)}`;
    }
    const c = new AbortController();
    res.on("close", () => c.abort());
    const upstream = await requestPublic(url.href, headers, c.signal);
    if (
      ![200, 206, 416].includes(upstream.statusCode) ||
      (upstream.statusCode !== 416 &&
        !/^(video\/(mp4|webm)|application\/octet-stream)/i.test(
          upstream.headers["content-type"] || "",
        ))
    ) {
      upstream.destroy();
      throw new SourceError("视频源暂时不可播放");
    }
    res.status(upstream.statusCode);
    for (const h of [
      "content-type",
      "content-length",
      "content-range",
      "accept-ranges",
    ])
      if (upstream.headers[h]) res.setHeader(h, upstream.headers[h]);
    res.setHeader(
      "Content-Type",
      /\.webm$/i.test(url.pathname) ? "video/webm" : "video/mp4",
    );
    await pipeline(upstream, res);
  });
  app.get("/api/playback/:bvid", async (req, res) => {
    const v = await getMetadata({
      bvid: req.params.bvid,
      page: Number(req.query.p || 1),
    });
    const stream = await getStream(v.bvid, v.page);
    res.json({
      url: `/api/stream/${v.bvid}?p=${v.page}`,
      duration: stream.duration,
      quality: stream.quality,
    });
  });
  app.get("/api/cover/:bvid", async (req, res) => {
    const v = await getMetadata({
      bvid: req.params.bvid,
      page: Number(req.query.p || 1),
    });
    const url = new URL(v._picture);
    if (url.protocol !== "https:" || !url.hostname.endsWith(".hdslb.com"))
      throw new SourceError("封面暂时不可用");
    const upstream = await fetchSource(url, {
      headers: HEADERS,
      signal: AbortSignal.timeout(15000),
      redirect: "error",
    });
    if (!upstream.ok) throw new SourceError("封面加载失败", 502);
    res.setHeader(
      "Content-Type",
      upstream.headers.get("content-type") || "image/jpeg",
    );
    res.setHeader("Cache-Control", "public, max-age=3600");
    await pipeline(Readable.fromWeb(upstream.body), res);
  });
  app.get("/api/stream/:bvid", async (req, res) => {
    const bvid = req.params.bvid,
      page = Number(req.query.p || 1);
    const v = await getMetadata({ bvid, page });
    const headers = { ...HEADERS };
    if (req.headers.range) {
      if (!/^bytes=\d*-\d*$/.test(req.headers.range))
        return res.status(416).end();
      headers.Range = req.headers.range;
    }
    if (mediaChunkBytes > 0) {
      const match = headers.Range?.match(/^bytes=(\d+)-(\d*)$/);
      const start = match ? Number(match[1]) : 0;
      if (!headers.Range || match)
        headers.Range = `bytes=${start}-${Math.min(match?.[2] ? Number(match[2]) : Infinity, start + mediaChunkBytes - 1)}`;
    }
    const controller = new AbortController();
    res.on("close", () => controller.abort());
    const open = async (url) => {
      const timeout = setTimeout(() => controller.abort(), 20000);
      try {
        return await fetchSource(url, {
          headers,
          signal: controller.signal,
          redirect: "error",
        });
      } finally {
        clearTimeout(timeout);
      }
    };
    let source = await getStream(v.bvid, v.page);
    let upstream = await open(source.url);
    if ([403, 410].includes(upstream.status)) {
      await upstream.body?.cancel();
      invalidateStream(bvid, page);
      source = await getStream(bvid, page);
      upstream = await open(source.url);
    }
    if (![200, 206, 416].includes(upstream.status)) {
      await upstream.body?.cancel();
      throw new SourceError("视频源暂时无法读取，请重试或使用官方播放器", 502);
    }
    res.status(upstream.status);
    for (const h of [
      "content-type",
      "content-length",
      "content-range",
      "accept-ranges",
    ])
      if (upstream.headers.has(h)) res.setHeader(h, upstream.headers.get(h));
    if (upstream.body) await pipeline(Readable.fromWeb(upstream.body), res);
    else res.end();
  });
  const locks = new Map();
  app.use("/api/sync", (req, res, next) => {
    const key = req.get("Authorization")?.replace(/^Bearer /, "");
    if (!/^[a-f0-9]{32}$/.test(key || ""))
      return res.status(401).json({ error: "同步码不正确" });
    req.syncFile = path.join(
      dataDir,
      createHash("sha256").update(key).digest("hex") + ".json",
    );
    next();
  });
  async function load(file) {
    try {
      return JSON.parse(await readFile(file, "utf8"));
    } catch (e) {
      if (e.code === "ENOENT") return emptyState();
      throw e;
    }
  }
  app.get("/api/sync", async (req, res) => res.json(await load(req.syncFile)));
  app.put("/api/sync", async (req, res) => {
    if (!validateState(req.body))
      return res.status(400).json({ error: "同步数据格式不正确" });
    const file = req.syncFile;
    const job = (locks.get(file) || Promise.resolve())
      .catch(() => {})
      .then(async () => {
        await mkdir(dataDir, { recursive: true, mode: 0o700 });
        const merged = mergeState(await load(file), req.body);
        // A concurrent queue edit wins by timestamp; discard dangling active pointers.
        for (const kind of ["content", "course"])
          if (!merged.queues[kind].ids.includes(merged.active[kind].id))
            merged.active[kind] = {
              id: null,
              updatedAt: Math.max(
                merged.active[kind].updatedAt,
                merged.queues[kind].updatedAt,
              ),
            };
        await writeFile(file + ".tmp", JSON.stringify(merged), { mode: 0o600 });
        await rename(file + ".tmp", file);
        return merged;
      });
    locks.set(file, job);
    try {
      res.json(await job);
    } finally {
      if (locks.get(file) === job) locks.delete(file);
    }
  });
  if (serveClient) {
    const root = path.resolve(
      path.dirname(fileURLToPath(import.meta.url)),
      "..",
    );
    app.use(express.static(path.join(root, "dist/client"), { maxAge: 0 }));
    app.get("/{*splat}", (req, res, next) =>
      req.path.startsWith("/api/")
        ? res.status(404).json({ error: "接口不存在" })
        : res.sendFile(
            path.join(root, "dist/client/index.html"),
            (err) => err && next(err),
          ),
    );
  }
  app.use((err, req, res, _next) => {
    if (res.headersSent) return res.end();
    res.status(err.status || 502).json({
      error: err instanceof SourceError ? err.message : "请求失败，请稍后重试",
    });
  });
  return app;
}
if (import.meta.url && process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT || 8787);
  createApp().listen(port, "0.0.0.0", () =>
    console.log(`Banlian server listening on port ${port}`),
  );
}
