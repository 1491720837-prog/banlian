import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { createApp } from "../server/index.mjs";
import { seedState, reduceSession } from "../src/session.js";
test("sync API authenticates rooms, persists state and merges simultaneous device writes", async () => {
  const dir = await mkdtemp(path.join(tmpdir(), "banlian-test-"));
  const server = createApp({ dataDir: dir }).listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  const url = `http://127.0.0.1:${server.address().port}`;
  const headers = {
    Authorization: `Bearer ${"a".repeat(32)}`,
    "Content-Type": "application/json",
  };
  try {
    assert.equal((await fetch(url + "/api/sync")).status, 401);
    assert.equal(
      (await fetch(url + "/api/sync", { method: "PUT", headers, body: "{}" }))
        .status,
      400,
    );
    assert.equal(
      (
        await fetch(url + "/api/sync", {
          method: "PUT",
          headers: { ...headers, Origin: "https://evil.example" },
          body: "{}",
        })
      ).status,
      403,
    );
    const s = seedState(),
      c = s.active.content.id,
      k = s.active.course.id;
    const a = reduceSession(s, {
      type: "progress",
      id: c,
      position: 900,
      duration: 6562,
      at: 10,
    });
    const b = reduceSession(s, {
      type: "progress",
      id: k,
      position: 480,
      duration: 1015,
      at: 11,
    });
    const results = await Promise.all(
      [a, b].map((state) =>
        fetch(url + "/api/sync", {
          method: "PUT",
          headers,
          body: JSON.stringify(state),
        }),
      ),
    );
    assert.ok(results.every((r) => r.ok));
    const result = await (await fetch(url + "/api/sync", { headers })).json();
    assert.equal(result.progress[c].position, 900);
    assert.equal(result.progress[k].position, 480);
    const otherRoom = await (
      await fetch(url + "/api/sync", {
        headers: { Authorization: `Bearer ${"b".repeat(32)}` },
      })
    ).json();
    assert.deepEqual(otherRoom.items, {});
    assert.equal(
      (
        await fetch(url + "/api/resolve", {
          method: "POST",
          headers,
          body: JSON.stringify({ url: "http://127.0.0.1/private" }),
        })
      ).status,
      422,
    );
  } finally {
    await new Promise((resolve) => server.close(resolve));
    await rm(dir, { recursive: true });
  }
});
