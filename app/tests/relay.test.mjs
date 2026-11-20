import test from "node:test";
import assert from "node:assert/strict";
import { isMediaRoute, forwardMedia } from "../worker/relay.js";
import { createApp } from "../server/index.mjs";
const key = "a".repeat(64);
test("media relay forwards Range and dedicated service auth without visitor credentials", async () => {
  const fetch = globalThis.fetch;
  let forwarded;
  try {
    globalThis.fetch = async (url, options) => {
      forwarded = { url: String(url), options };
      return new Response("sample", {
        status: 206,
        headers: {
          "Content-Type": "video/mp4",
          "Content-Range": "bytes 0-5/100",
          "Set-Cookie": "never-forward=1",
        },
      });
    };
    const req = new Request("https://app.test/api/stream/BV1234567890?p=2", {
      headers: {
        Range: "bytes=0-5",
        Cookie: "login=private",
        Authorization: "Bearer private",
        "oai-authenticated-user-id": "owner",
      },
    });
    const r = await forwardMedia(req, {
      MEDIA_BACKEND_URL: "https://media.example/",
      MEDIA_BACKEND_KEY: key,
    });
    assert.equal(
      forwarded.url,
      "https://media.example/api/stream/BV1234567890?p=2",
    );
    assert.equal(forwarded.options.headers.get("Range"), "bytes=0-5");
    assert.equal(forwarded.options.headers.get("X-Banlian-Relay-Key"), key);
    for (const h of ["cookie", "authorization", "oai-authenticated-user-id"])
      assert.equal(forwarded.options.headers.get(h), null);
    assert.equal(r.status, 206);
    assert.equal(r.headers.get("set-cookie"), null);
    assert.equal(r.headers.get("content-range"), "bytes 0-5/100");
    await assert.rejects(() =>
      forwardMedia(req, {
        MEDIA_BACKEND_URL: "https://app.test/",
        MEDIA_BACKEND_KEY: key,
      }),
    );
    await assert.rejects(() =>
      forwardMedia(new Request("https://app.test/api/sync"), {
        MEDIA_BACKEND_URL: "https://media.example/",
        MEDIA_BACKEND_KEY: key,
      }),
    );
    globalThis.fetch = async () =>
      new Response(null, {
        status: 302,
        headers: { Location: "https://evil.example/" },
      });
    await assert.rejects(() =>
      forwardMedia(req, {
        MEDIA_BACKEND_URL: "https://media.example/",
        MEDIA_BACKEND_KEY: key,
      }),
    );
  } finally {
    globalThis.fetch = fetch;
  }
  assert.ok(!isMediaRoute("/api/sync"));
  assert.ok(!isMediaRoute("/api/anything"));
});
test("standalone video backend requires the configured service credential", async () => {
  const server = createApp({ mediaBackendKey: key }).listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  const url = `http://127.0.0.1:${server.address().port}/api/health`;
  try {
    assert.equal((await fetch(url)).status, 401);
    assert.equal(
      (await fetch(url, { headers: { "X-Banlian-Relay-Key": "x".repeat(64) } }))
        .status,
      401,
    );
    assert.equal(
      (await fetch(url, { headers: { "X-Banlian-Relay-Key": key } })).status,
      200,
    );
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test("Miaoda relay uses the published app base path and its own Bearer key", async () => {
  const original = globalThis.fetch;
  let forwarded;
  try {
    globalThis.fetch = async (url, options) => {
      forwarded = { url: String(url), options };
      return Response.json({ url: "/api/stream/BV1234567890" });
    };
    const req = new Request("https://app.test/api/playback/BV1234567890?p=1", {
      headers: { Authorization: "Bearer visitor", Cookie: "session=visitor" },
    });
    await forwardMedia(req, {
      MEDIA_BACKEND_MODE: "miaoda",
      MEDIA_BACKEND_URL: "https://media.example/app/app_example",
      MEDIA_BACKEND_KEY: "service-key-only-123456789",
    });
    assert.equal(
      forwarded.url,
      "https://media.example/app/app_example/openapi/media/playback/BV1234567890?p=1",
    );
    assert.equal(
      forwarded.options.headers.get("Authorization"),
      "Bearer service-key-only-123456789",
    );
    assert.equal(forwarded.options.headers.get("Cookie"), null);
    globalThis.fetch = async () =>
      Response.json(
        {
          error: { code: "DENIED", message: "backend unavailable" },
          stack: "must not leak",
        },
        { status: 502 },
      );
    const r = await forwardMedia(req, {
      MEDIA_BACKEND_MODE: "miaoda",
      MEDIA_BACKEND_URL: "https://media.example/app/app_example",
      MEDIA_BACKEND_KEY: "service-key-only-123456789",
    });
    assert.equal(r.status, 502);
    assert.deepEqual(await r.json(), { error: "backend unavailable" });
  } finally {
    globalThis.fetch = original;
  }
});
