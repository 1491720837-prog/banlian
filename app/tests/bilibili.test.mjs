import test from "node:test";
import assert from "node:assert/strict";
import { getMetadata, getStream, SourceError } from "../server/bilibili.mjs";

test("Bilibili HTTP rejection remains a retriable source error without leaking response bodies", async () => {
  const original = globalThis.fetch,
    log = console.error,
    calls = [],
    logs = [];
  try {
    console.error = (...parts) => logs.push(parts.join(" "));
    globalThis.fetch = async (url, options) => {
      calls.push({ url: String(url), options });
      return new Response(JSON.stringify({ code: -412, message: "blocked" }), {
        status: 503,
        headers: { "Content-Type": "application/json" },
      });
    };
    await assert.rejects(
      () => getMetadata({ bvid: "BV1234567890", page: 1 }),
      (e) =>
        e instanceof SourceError &&
        e.status === 502 &&
        e.message.includes("HTTP 503"),
    );
    assert.equal(calls.length, 1);
    assert.equal(
      calls[0].options.headers.Referer,
      "https://www.bilibili.com/video/BV1234567890/",
    );
    assert.ok(logs[0].includes('"status":503'));
    assert.ok(!logs[0].includes("blocked"));
    globalThis.fetch = async (url) => {
      const playback = String(url).includes("playurl");
      return Response.json({
        code: 0,
        data: playback
          ? {
              format: "mp4",
              quality: 16,
              timelength: 1014000,
              durl: [{ url: "https://upos.example.bilivideo.com/public.mp4" }],
            }
          : {
              title: "example",
              owner: { name: "uploader" },
              pic: "https://i0.hdslb.com/a.jpg",
              pages: [{ cid: 1, duration: 1014 }],
            },
      });
    };
    const metadata = await getMetadata({ bvid: "BV1234567890", page: 1 });
    assert.equal(metadata.title, "example");
    const stream = await getStream("BV1234567890", 1);
    assert.equal(stream.duration, 1014);
    assert.equal(stream.quality, 16);
  } finally {
    globalThis.fetch = original;
    console.error = log;
  }
});

test("HTTP 412 can use the public signed web protocol, without login cookies", async () => {
  const original = globalThis.fetch,
    log = console.error,
    calls = [];
  try {
    console.error = () => {};
    globalThis.fetch = async (url, options) => {
      const u = new URL(url);
      calls.push({ url: u, headers: options.headers });
      if (u.pathname === "/x/frontend/finger/spi")
        return new Response("{}", { status: 412 });
      if (u.pathname === "/x/web-interface/view")
        return new Response("{}", { status: 412 });
      if (u.pathname === "/x/web-interface/nav")
        return Response.json({
          code: -101,
          data: {
            wbi_img: {
              img_url:
                "https://i0.hdslb.com/bfs/wbi/7cd084941338484aae1ad9425b84077c.png",
              sub_url:
                "https://i0.hdslb.com/bfs/wbi/4932caff0ff746eab6f01bf08b70ac45.png",
            },
          },
        });
      assert.equal(u.pathname, "/x/web-interface/wbi/view/detail");
      assert.match(u.searchParams.get("w_rid"), /^[a-f0-9]{32}$/);
      assert.equal(u.searchParams.get("platform"), "web");
      return Response.json({
        code: 0,
        data: {
          View: {
            title: "signed example",
            owner: { name: "uploader" },
            pic: "https://i0.hdslb.com/a.jpg",
            pages: [{ cid: 10, duration: 30 }],
          },
        },
      });
    };
    const m = await getMetadata({ bvid: "BV0987654321", page: 1 });
    assert.equal(m.title, "signed example");
    assert.equal(calls.length, 4);
    assert.ok(
      calls.every(
        (c) =>
          !Object.keys(c.headers).some((h) => h.toLowerCase() === "cookie"),
      ),
    );
  } finally {
    globalThis.fetch = original;
    console.error = log;
  }
});
