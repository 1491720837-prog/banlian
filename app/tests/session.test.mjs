import { test } from "node:test";
import assert from "node:assert/strict";
import { seedState, reduceSession } from "../src/session.js";
import { mergeState, validateState } from "../server/model.mjs";
import { parseInput } from "../server/bilibili.mjs";
test("shared links normalize BV and preserve multi-part selection", () => {
  assert.deepEqual(
    parseInput(
      "分享视频 https://www.bilibili.com/video/BV1GQgg6yEy5/?p=2&tracking=abc",
    ),
    { bvid: "BV1GQgg6yEy5", page: 2 },
  );
  assert.throws(() => parseInput("https://example.com/"));
  assert.throws(() => parseInput("BV1GQgg6yEy5?p=0"));
});
test("switching courses preserves independent content bookmark and course bookmark", () => {
  let s = seedState();
  const content = s.active.content.id,
    course = s.active.course.id,
    next = s.queues.course.ids[1];
  s = reduceSession(s, {
    type: "progress",
    id: content,
    position: 900,
    duration: 6562,
    at: 10,
  });
  s = reduceSession(s, {
    type: "progress",
    id: course,
    position: 480,
    duration: 1015,
    at: 11,
  });
  s = reduceSession(s, { type: "select", kind: "course", id: next, at: 12 });
  assert.equal(s.progress[content].position, 900);
  assert.equal(s.progress[course].position, 480);
  assert.equal(s.active.content.id, content);
  assert.equal(s.active.course.id, next);
});
test("ending advances the same queue and then leaves the other queue untouched", () => {
  let s = seedState(),
    content = s.active.content.id;
  s = reduceSession(s, {
    type: "ended",
    kind: "course",
    id: s.active.course.id,
    duration: 1015,
    at: 10,
  });
  assert.equal(s.active.course.id, s.queues.course.ids[1]);
  s = reduceSession(s, {
    type: "ended",
    kind: "course",
    id: s.active.course.id,
    duration: 973,
    at: 11,
  });
  assert.equal(s.active.course.id, null);
  assert.equal(s.active.content.id, content);
  assert.ok(validateState(s));
});
test("replay resets a completed video, while removal retains history and re-add restores it", () => {
  let s = seedState(),
    id = s.active.content.id,
    item = s.items[id];
  s = reduceSession(s, {
    type: "ended",
    kind: "content",
    id,
    duration: 6562,
    at: 10,
  });
  s = reduceSession(s, { type: "select", kind: "content", id, at: 11 });
  assert.equal(s.progress[id].position, 0);
  assert.equal(s.progress[id].completed, false);
  s = reduceSession(s, {
    type: "progress",
    id,
    position: 420,
    duration: 6562,
    at: 12,
  });
  s = reduceSession(s, { type: "remove", kind: "content", id, at: 13 });
  s = reduceSession(s, { type: "add", kind: "content", item, at: 14 });
  assert.equal(s.progress[id].position, 420);
  assert.equal(s.active.content.id, id);
});
test("sync merges different video updates and rejects stale progress", () => {
  let a = seedState(),
    b = seedState();
  const id = a.active.content.id,
    course = a.active.course.id;
  a = reduceSession(a, {
    type: "progress",
    id,
    position: 900,
    duration: 6562,
    at: 30,
  });
  b = reduceSession(b, {
    type: "progress",
    id,
    position: 12,
    duration: 6562,
    at: 20,
  });
  b = reduceSession(b, {
    type: "progress",
    id: course,
    position: 120,
    duration: 1015,
    at: 21,
  });
  const m = mergeState(a, b);
  assert.equal(m.progress[id].position, 900);
  assert.equal(m.progress[course].position, 120);
  assert.ok(validateState(m));
});
test("concurrent removal cannot produce a dangling selection", () => {
  const a = seedState(),
    b = reduceSession(a, {
      type: "remove",
      kind: "course",
      id: a.active.course.id,
      at: 10,
    });
  const m = mergeState(a, b);
  assert.ok(validateState(m));
  assert.ok(!m.queues.course.ids.includes(a.active.course.id));
});
test("validation rejects invalid queues and non-finite progress", () => {
  let s = seedState();
  assert.ok(validateState(s));
  s.queues.content.ids.push(s.queues.content.ids[0]);
  assert.equal(validateState(s), false);
  s = seedState();
  s.progress[s.active.content.id] = {
    position: Infinity,
    duration: 100,
    completed: false,
    updatedAt: 10,
  };
  assert.equal(validateState(s), false);
});
