export const KINDS = ["content", "course"];
export const emptyState = () => ({
  version: 1,
  items: {},
  progress: {},
  queues: {
    content: { ids: [], updatedAt: 0 },
    course: { ids: [], updatedAt: 0 },
  },
  active: {
    content: { id: null, updatedAt: 0 },
    course: { id: null, updatedAt: 0 },
  },
});
const latest = (a, b) =>
  Number(b?.updatedAt || 0) > Number(a?.updatedAt || 0) ? b : a;
export function mergeState(a = emptyState(), b = emptyState()) {
  const out = emptyState();
  for (const field of ["items", "progress"]) {
    for (const id of new Set([
      ...Object.keys(a[field] || {}),
      ...Object.keys(b[field] || {}),
    ])) {
      out[field][id] = latest(a[field]?.[id], b[field]?.[id]) || b[field]?.[id];
    }
  }
  for (const kind of KINDS) {
    out.queues[kind] =
      latest(a.queues?.[kind], b.queues?.[kind]) || out.queues[kind];
    out.active[kind] =
      latest(a.active?.[kind], b.active?.[kind]) || out.active[kind];
    if (!out.queues[kind].ids.includes(out.active[kind].id))
      out.active[kind] = {
        id: null,
        updatedAt: Math.max(
          out.queues[kind].updatedAt,
          out.active[kind].updatedAt,
        ),
      };
  }
  return out;
}
export function validateState(s) {
  if (
    !s ||
    s.version !== 1 ||
    !s.items ||
    !s.progress ||
    !s.queues ||
    !s.active
  )
    return false;
  if (Object.keys(s.items).length > 500 || Object.keys(s.progress).length > 500)
    return false;
  for (const [id, item] of Object.entries(s.items)) {
    if (
      id.length > 100 ||
      !item ||
      item.id !== id ||
      !KINDS.includes(item.kind) ||
      !validSource(item) ||
      typeof item.title !== "string" ||
      item.title.length > 500 ||
      !Number.isFinite(item.updatedAt)
    )
      return false;
  }
  for (const p of Object.values(s.progress))
    if (
      !p ||
      !Number.isFinite(p.position) ||
      p.position < 0 ||
      !Number.isFinite(p.duration) ||
      p.duration < 0 ||
      !Number.isFinite(p.updatedAt) ||
      typeof p.completed !== "boolean"
    )
      return false;
  for (const kind of KINDS) {
    const q = s.queues[kind],
      a = s.active[kind];
    if (
      !q ||
      !Array.isArray(q.ids) ||
      q.ids.length > 500 ||
      new Set(q.ids).size !== q.ids.length ||
      !Number.isFinite(q.updatedAt) ||
      q.ids.some((id) => s.items[id]?.kind !== kind)
    )
      return false;
    if (
      !a ||
      !Number.isFinite(a.updatedAt) ||
      (a.id !== null &&
        (!q.ids.includes(a.id) || s.items[a.id]?.provider === "web"))
    )
      return false;
  }
  return true;
}
export function nextInQueue(state, kind, id) {
  const ids = state.queues[kind].ids;
  for (let i = ids.indexOf(id) + 1; i < ids.length; i++)
    if (
      !state.progress[ids[i]]?.completed &&
      state.items[ids[i]]?.provider !== "web"
    )
      return ids[i];
  return null;
}
function validSource(item) {
  if (item.provider === "mango")
    return (
      /^[a-f0-9]{24}$/.test(item.sourceId) &&
      /^\d{1,14}$/.test(item.videoId) &&
      /^https:\/\/(?:www\.|w\.|m\.)?mgtv\.com\/[bv]\//.test(item.source)
    );
  if (!item.provider || item.provider === "bilibili")
    return (
      /^BV[0-9A-Za-z]{10}$/.test(item.bvid) &&
      Number.isInteger(item.page) &&
      item.page >= 1 &&
      item.page <= 1000
    );
  if (
    !["direct", "web"].includes(item.provider) ||
    !/^[a-f0-9]{24}$/.test(item.sourceId)
  )
    return false;
  try {
    const url = new URL(item.source);
    return (
      url.protocol === "https:" &&
      !url.username &&
      !url.password &&
      !url.port &&
      (item.provider === "web" || /\.(mp4|webm)$/i.test(url.pathname))
    );
  } catch {
    return false;
  }
}
