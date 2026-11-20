import test from "node:test";
import assert from "node:assert/strict";
import worker from "../worker/index.js";
import { saveRoom, loadRoom } from "../worker/storage.js";
import { grant, source } from "../worker/tokens.js";
import { rewriteHls } from "../server/hls.mjs";
import { seedState, reduceSession } from "../src/session.js";
import { validateState } from "../server/model.mjs";
const secret = "1".repeat(64);
function bucket() {
  let value,
    version = 0;
  return {
    async get() {
      const snapshot = value;
      const etag = String(version);
      return snapshot ? { etag, json: async () => JSON.parse(snapshot) } : null;
    },
    async put(_key, text, { onlyIf }) {
      if (
        onlyIf instanceof Headers
          ? value !== undefined
          : onlyIf.etagMatches !== String(version)
      )
        return null;
      value = text;
      version++;
      return { etag: String(version) };
    },
  };
}
test("cloud storage retains independent bookmarks under concurrent first-device writes", async () => {
  const b = bucket(),
    s = seedState(),
    c = s.active.content.id,
    k = s.active.course.id;
  await Promise.all([
    saveRoom(
      b,
      "room",
      reduceSession(s, {
        type: "progress",
        id: c,
        position: 900,
        duration: 6562,
        at: 10,
      }),
    ),
    saveRoom(
      b,
      "room",
      reduceSession(s, {
        type: "progress",
        id: k,
        position: 420,
        duration: 1015,
        at: 11,
      }),
    ),
  ]);
  const out = await loadRoom(b, "room");
  assert.equal(out.progress[c].position, 900);
  assert.equal(out.progress[k].position, 420);
});
test("cloud API enforces origin, sync authentication, size and schema", async () => {
  const env = { BUCKET: bucket() };
  const req = (method, body, headers = {}) =>
    new Request("https://app.test/api/sync", {
      method,
      headers: {
        Authorization: "Bearer " + "a".repeat(32),
        "Content-Type": "application/json",
        ...headers,
      },
      body,
    });
  assert.equal(
    (await worker.fetch(new Request("https://app.test/api/sync"), env)).status,
    401,
  );
  assert.equal((await worker.fetch(req("PUT", "{}"), env)).status, 400);
  assert.equal(
    (await worker.fetch(req("PUT", "{}", { Origin: "https://evil.test" }), env))
      .status,
    403,
  );
  assert.equal(
    (await worker.fetch(req("PUT", " ".repeat(2097153)), env)).status,
    413,
  );
  const state = seedState();
  assert.equal(
    (await worker.fetch(req("PUT", JSON.stringify(state)), env)).status,
    200,
  );
  assert.deepEqual(await (await worker.fetch(req("GET"), env)).json(), state);
});
test("HLS grants survive isolate restarts, reject tampering, expired tokens and other domains", async () => {
  const url = "https://video.mgtv.com/public/a.m3u8?signature=example";
  const token = (await grant(url, secret, 1000)).split("/").pop();
  assert.equal(await source(token, secret, 2000), url);
  await assert.rejects(() => source(token, "2".repeat(64), 2000));
  await assert.rejects(() =>
    source(token.slice(0, -8) + "aaaaaaaa", secret, 2000),
  );
  await assert.rejects(() => source(token, secret, 10801001));
  await assert.rejects(() => grant("https://evil.example/a.m3u8", secret));
});
test("HLS rewriting covers master, segments and maps while rejecting encrypted and private targets", () => {
  const targets = [];
  const base = "https://video.mgtv.com/path/master.m3u8";
  const out = rewriteHls(
    '#EXTM3U\n#EXT-X-MAP:URI="init.mp4"\n#EXTINF:10,\nseg.ts\n#EXT-X-STREAM-INF:BANDWIDTH=120\n../variant.m3u8',
    base,
    (u) => {
      targets.push(u);
      return "/opaque/" + targets.length;
    },
  );
  assert.equal(targets.length, 3);
  assert.ok(out.includes('URI="/opaque/1"'));
  assert.equal(targets[2], "https://video.mgtv.com/variant.m3u8");
  assert.throws(() =>
    rewriteHls('#EXTM3U\n#EXT-X-KEY:METHOD=AES-128,URI="key"', base),
  );
  assert.throws(() => rewriteHls("#EXTM3U\nhttps://127.0.0.1/seg.ts", base));
});
test("Mango episodes keep independent resumable progress through the existing sync schema", () => {
  let s = reduceSession(seedState(), {
    type: "add",
    kind: "content",
    now: true,
    at: 10,
    item: {
      provider: "mango",
      sourceId: "c".repeat(24),
      videoId: "24786521",
      source: "https://www.mgtv.com/b/914227/24786521.html",
      title: "后会友期 第5期上",
      duration: 4096,
    },
  });
  const id = s.active.content.id;
  s = reduceSession(s, {
    type: "progress",
    id,
    position: 1200,
    duration: 4096,
    at: 11,
  });
  assert.ok(validateState(s));
  assert.equal(s.progress[id].position, 1200);
});
