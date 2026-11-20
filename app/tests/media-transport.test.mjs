import test from "node:test";
import assert from "node:assert/strict";
import { createApp } from "../server/index.mjs";
import { configureSourceTransport } from "../server/transport.mjs";

test("cloud media runtime bounds open-ended video reads and preserves explicit small ranges", async () => {
  const ranges = [];
  configureSourceTransport(async (url, options = {}) => {
    const u = new URL(url);
    if (u.pathname === "/x/web-interface/view")
      return Response.json({
        code: 0,
        data: {
          title: "transport test",
          owner: { name: "uploader" },
          pic: "https://i0.hdslb.com/public.jpg",
          pages: [{ cid: 1, duration: 100 }],
        },
      });
    if (u.pathname === "/x/player/playurl")
      return Response.json({
        code: 0,
        data: {
          format: "mp4",
          quality: 16,
          timelength: 100000,
          durl: [{ url: "https://public.bilivideo.com/video.mp4" }],
        },
      });
    const range = new Headers(options.headers).get("range");
    ranges.push(range);
    return new Response(new Uint8Array(16), {
      status: 206,
      headers: { "Content-Type": "video/mp4", "Content-Length": "16" },
    });
  });
  const server = createApp({
    serveClient: false,
    mediaChunkBytes: 2097152,
  }).listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  const base = `http://127.0.0.1:${server.address().port}/api/stream/BV1111111111`;
  try {
    for (const range of [
      undefined,
      "bytes=0-",
      "bytes=5000000-",
      "bytes=0-1023",
      "bytes=0-9999999",
    ]) {
      const r = await fetch(base, { headers: range ? { Range: range } : {} });
      assert.equal(r.status, 206);
      await r.arrayBuffer();
    }
    assert.deepEqual(ranges, [
      "bytes=0-2097151",
      "bytes=0-2097151",
      "bytes=5000000-7097151",
      "bytes=0-1023",
      "bytes=0-2097151",
    ]);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
