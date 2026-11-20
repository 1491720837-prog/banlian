import test from "node:test";
import assert from "node:assert/strict";
import {
  getMetadata,
  HEADERS,
  anonymousVisitorStatus,
} from "../server/bilibili.mjs";
test("source-issued anonymous cookies stay scoped to public API requests", async () => {
  const original = globalThis.fetch,
    log = console.error;
  const calls = [];
  try {
    console.error = () => {};
    globalThis.fetch = async (url, options) => {
      const path = new URL(url).pathname;
      calls.push({ path, headers: options.headers });
      if (path === "/x/frontend/finger/spi")
        return Response.json({
          code: 0,
          data: {
            b_3: "source-issued-anonymous-visitor3",
            b_4: "source-issued-anonymous-visitor4",
          },
        });
      if (!options.headers.Cookie) return new Response("{}", { status: 412 });
      return Response.json({
        code: 0,
        data: {
          title: "public example",
          owner: { name: "uploader" },
          pic: "https://i0.hdslb.com/public.jpg",
          pages: [{ cid: 1, duration: 30 }],
        },
      });
    };
    assert.equal(
      (await getMetadata({ bvid: "BV2222222222", page: 1 })).title,
      "public example",
    );
    assert.equal(calls.length, 3);
    assert.equal(calls[0].headers.Cookie, undefined);
    assert.equal(
      calls[2].headers.Cookie,
      "buvid3=source-issued-anonymous-visitor3; buvid4=source-issued-anonymous-visitor4",
    );
    assert.equal(HEADERS.Cookie, undefined);
    assert.equal(anonymousVisitorStatus().ready, true);
  } finally {
    globalThis.fetch = original;
    console.error = log;
  }
});
