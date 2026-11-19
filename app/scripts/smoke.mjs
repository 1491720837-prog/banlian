import assert from "node:assert/strict";
const base = process.env.BASE_URL || "http://127.0.0.1:8787";
for (const bvid of ["BV1GQgg6yEy5", "BV1aV411y7Nn", "BV1Gz421C7G1"]) {
  const m = await fetch(base + "/api/resolve", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ url: `https://www.bilibili.com/video/${bvid}/` }),
    signal: AbortSignal.timeout(20000),
  });
  const metadata = await m.json();
  assert.equal(m.status, 200, JSON.stringify(metadata));
  const p = await fetch(base + `/api/playback/${bvid}`, {
    signal: AbortSignal.timeout(20000),
  });
  const playback = await p.json();
  assert.equal(p.status, 200, JSON.stringify(playback));
  const media = await fetch(base + playback.url, {
    headers: { Range: "bytes=0-1023" },
    signal: AbortSignal.timeout(25000),
  });
  assert.equal(media.status, 206);
  const bytes = Buffer.from(await media.arrayBuffer());
  assert.equal(bytes.length, 1024);
  assert.equal(bytes.toString("ascii", 4, 8), "ftyp");
  const cover = await fetch(base + metadata.cover, {
    signal: AbortSignal.timeout(20000),
  });
  assert.equal(cover.status, 200);
  assert.match(cover.headers.get("content-type"), /^image\//);
  await cover.body.cancel();
  console.log(
    JSON.stringify({
      bvid,
      title: metadata.title,
      duration: playback.duration,
      quality: playback.quality,
      range: media.status,
      bytes: bytes.length,
      cover: cover.status,
    }),
  );
}
