import { test } from "node:test";
import assert from "node:assert/strict";
import { classifySource, publicUrl } from "../server/sources.mjs";
import { seedState, reduceSession } from "../src/session.js";
import { validateState } from "../server/model.mjs";
import { constrainPip } from "../src/pip-geometry.js";
test("source routing distinguishes Bilibili, public media and external web pages", () => {
  assert.equal(classifySource("BV1GQgg6yEy5").provider, "bilibili");
  assert.equal(
    classifySource("https://media.w3.org/2010/05/sintel/trailer.mp4").provider,
    "direct",
  );
  assert.equal(
    classifySource("https://www.mgtv.com/b/123/456.html").provider,
    "web",
  );
  for (const url of [
    "http://example.com/a.mp4",
    "https://127.0.0.1/a.mp4",
    "https://2130706433/a.mp4",
    "https://[::1]/a.mp4",
    "https://[::ffff:127.0.0.1]/a.mp4",
    "https://10.0.0.1/a.mp4",
    "https://user:password@example.com/a.mp4",
    "https://localhost/a.mp4",
  ])
    assert.throws(() => publicUrl(url));
});
test("reordering preserves both selections and bookmarks, rejects missing or duplicate items", () => {
  let s = seedState();
  const course = s.active.course.id,
    content = s.active.content.id;
  s = reduceSession(s, {
    type: "progress",
    id: course,
    position: 400,
    duration: 1015,
    at: 10,
  });
  const ids = [...s.queues.course.ids].reverse();
  const result = reduceSession(s, {
    type: "reorder",
    kind: "course",
    ids,
    at: 11,
  });
  assert.deepEqual(result.queues.course.ids, ids);
  assert.equal(result.active.course.id, course);
  assert.equal(result.active.content.id, content);
  assert.equal(result.progress[course].position, 400);
  assert.equal(
    reduceSession(result, {
      type: "reorder",
      kind: "course",
      ids: [course, course],
    }),
    result,
  );
});
test("external bookmarks are synced but never auto-started or used as an active player", () => {
  let s = seedState();
  const item = {
    provider: "web",
    sourceId: "a".repeat(24),
    source: "https://www.mgtv.com/b/123/456.html",
    title: "芒果 TV",
    duration: 0,
  };
  s = reduceSession(s, {
    type: "add",
    kind: "course",
    item,
    now: true,
    at: 10,
  });
  assert.ok(validateState(s));
  assert.equal(s.active.course.id, "course:BV1aV411y7Nn:1");
  s = reduceSession(s, {
    type: "ended",
    kind: "course",
    id: s.active.course.id,
    duration: 1015,
    at: 11,
  });
  s = reduceSession(s, {
    type: "ended",
    kind: "course",
    id: s.active.course.id,
    duration: 973,
    at: 12,
  });
  assert.equal(s.active.course.id, null);
  assert.ok(validateState(s));
});
test("direct-media queue records can retain progress without a Bilibili identifier", () => {
  let s = seedState();
  s = reduceSession(s, {
    type: "add",
    kind: "content",
    now: true,
    at: 10,
    item: {
      provider: "direct",
      sourceId: "b".repeat(24),
      source: "https://media.w3.org/2010/05/sintel/trailer.mp4",
      title: "trailer.mp4",
      duration: 0,
    },
  });
  const id = s.active.content.id;
  s = reduceSession(s, {
    type: "progress",
    id,
    position: 17,
    duration: 52,
    at: 11,
  });
  assert.ok(validateState(s));
  assert.equal(s.progress[id].position, 17);
});
test("free scaling and movement keep the whole inset inside small and large stages", () => {
  for (const stage of [
    { width: 350, height: 200 },
    { width: 1120, height: 504 },
    { width: 300, height: 100 },
    { width: 0, height: 0 },
  ])
    for (const rect of [
      { width: 2000, left: -300, top: 4000 },
      { width: 10, left: 9999, top: -50 },
    ]) {
      const result = constrainPip(stage, rect);
      assert.ok(result.left >= 0 && result.top >= 0);
      assert.ok(result.left + result.width <= stage.width + 0.01);
      assert.ok(result.top + result.height <= stage.height + 0.01);
    }
});
