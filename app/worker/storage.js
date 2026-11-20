import { emptyState, mergeState } from "../server/model.mjs";
import { SourceError } from "../server/bilibili.mjs";

// R2 conditional writes serialize edits across isolates without process-local locks.
export async function loadRoom(bucket, key) {
  const row = await bucket.get(key);
  return row ? await row.json() : emptyState();
}
export async function saveRoom(bucket, key, state) {
  for (let attempt = 0; attempt < 8; attempt++) {
    const row = await bucket.get(key);
    const merged = mergeState(row ? await row.json() : emptyState(), state);
    const saved = await bucket.put(key, JSON.stringify(merged), {
      onlyIf: row
        ? { etagMatches: row.etag }
        : new Headers({ "If-None-Match": "*" }),
      httpMetadata: { contentType: "application/json" },
    });
    if (saved) return merged;
  }
  throw new SourceError("另一台设备正在同步，请稍后重试", 409);
}
