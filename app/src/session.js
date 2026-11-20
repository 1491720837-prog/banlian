import { useCallback, useEffect, useRef, useState } from "react";
import {
  emptyState,
  mergeState,
  nextInQueue,
  validateState,
} from "../server/model.mjs";
const STATE_KEY = "banlian.session.v1",
  ROOM_KEY = "banlian.room.v1";
let lastStamp = 0;
const stamp = () => (lastStamp = Math.max(Date.now(), lastStamp + 1));
const demos = [
  {
    bvid: "BV1GQgg6yEy5",
    kind: "content",
    title: "对话曹原：AI for Science 爆发，一个新时代到来了",
    author: "硅谷101",
    duration: 6562,
    page: 1,
  },
  {
    bvid: "BV1aV411y7Nn",
    kind: "course",
    title: "躺床全身训练 · 10 个动作",
    author: "欧阳春晓Aurora",
    duration: 1015,
    page: 1,
  },
  {
    bvid: "BV1Gz421C7G1",
    kind: "course",
    title: "丝滑美背 · 口令指导",
    author: "欧阳春晓Aurora",
    duration: 973,
    page: 1,
  },
];
export function seedState() {
  const s = emptyState();
  for (const d of demos) {
    const id = `${d.kind}:${d.bvid}:1`;
    s.items[id] = {
      ...d,
      id,
      cover: `/covers/${d.bvid}.jpg`,
      source: `https://www.bilibili.com/video/${d.bvid}/`,
      updatedAt: 1,
    };
    s.queues[d.kind].ids.push(id);
    s.queues[d.kind].updatedAt = 1;
    if (!s.active[d.kind].id) s.active[d.kind] = { id, updatedAt: 1 };
  }
  return s;
}
export function reduceSession(s, action) {
  const t = action.at || stamp();
  if (action.type === "merge") return mergeState(s, action.state);
  if (action.type === "add") {
    const item = {
      ...action.item,
      kind: action.kind,
      id: action.item.sourceId
        ? `${action.kind}:${action.item.provider}:${action.item.sourceId}`
        : `${action.kind}:${action.item.bvid}:${action.item.page}`,
      updatedAt: t,
    };
    const previous = s.items[item.id];
    if (item.bvid && !item.duration && previous) {
      // Adding the same link should not discard metadata already in the queue.
      Object.assign(item, {
        title: previous.title,
        duration: previous.duration,
        cover: previous.cover,
        author: previous.author,
      });
    }
    const ids = s.queues[action.kind].ids;
    return {
      ...s,
      items: { ...s.items, [item.id]: item },
      queues: {
        ...s.queues,
        [action.kind]: {
          ids: ids.includes(item.id) ? ids : [...ids, item.id],
          updatedAt: t,
        },
      },
      active:
        item.provider !== "web" && (!s.active[action.kind].id || action.now)
          ? { ...s.active, [action.kind]: { id: item.id, updatedAt: t } }
          : s.active,
    };
  }
  if (action.type === "select") {
    if (action.id && !s.queues[action.kind].ids.includes(action.id)) return s;
    if (s.items[action.id]?.provider === "web") return s;
    const progress = action.id && s.progress[action.id];
    return {
      ...s,
      active: { ...s.active, [action.kind]: { id: action.id, updatedAt: t } },
      progress: progress?.completed
        ? {
            ...s.progress,
            [action.id]: {
              ...progress,
              position: 0,
              completed: false,
              updatedAt: t,
            },
          }
        : s.progress,
    };
  }
  if (action.type === "progress")
    return {
      ...s,
      progress: {
        ...s.progress,
        [action.id]: {
          position: Math.max(0, action.position),
          duration: action.duration || s.items[action.id]?.duration || 0,
          completed: !!action.completed,
          updatedAt: t,
        },
      },
    };
  if (action.type === "ended") {
    const next = nextInQueue(s, action.kind, action.id);
    return {
      ...s,
      progress: {
        ...s.progress,
        [action.id]: {
          position: action.duration,
          duration: action.duration,
          completed: true,
          updatedAt: t,
        },
      },
      active: { ...s.active, [action.kind]: { id: next, updatedAt: t } },
    };
  }
  if (action.type === "move") {
    const ids = [...s.queues[action.kind].ids],
      i = ids.indexOf(action.id),
      j = i + action.direction;
    if (i < 0 || j < 0 || j >= ids.length) return s;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    return {
      ...s,
      queues: { ...s.queues, [action.kind]: { ids, updatedAt: t } },
    };
  }
  if (action.type === "reorder") {
    const ids = action.ids,
      previous = s.queues[action.kind].ids;
    if (
      !Array.isArray(ids) ||
      ids.length !== previous.length ||
      new Set(ids).size !== ids.length ||
      ids.some((id) => !previous.includes(id))
    )
      return s;
    return {
      ...s,
      queues: { ...s.queues, [action.kind]: { ids: [...ids], updatedAt: t } },
    };
  }
  if (action.type === "remove") {
    const kind = action.kind,
      ids = s.queues[kind].ids.filter((id) => id !== action.id);
    const next =
      s.active[kind].id === action.id
        ? nextInQueue(s, kind, action.id)
        : s.active[kind].id;
    return {
      ...s,
      queues: { ...s.queues, [kind]: { ids, updatedAt: t } },
      active: { ...s.active, [kind]: { id: next, updatedAt: t } },
    };
  }
  return s;
}
function load() {
  try {
    const s = JSON.parse(localStorage.getItem(STATE_KEY));
    return validateState(s) ? s : seedState();
  } catch {
    return seedState();
  }
}
function room() {
  let key = localStorage.getItem(ROOM_KEY);
  if (!/^[a-f0-9]{32}$/.test(key || "")) {
    key = Array.from(crypto.getRandomValues(new Uint8Array(16)), (x) =>
      x.toString(16).padStart(2, "0"),
    ).join("");
    localStorage.setItem(ROOM_KEY, key);
  }
  return key;
}
export function useSession() {
  const [state, setState] = useState(load),
    [syncKey, setSyncKey] = useState(room),
    [syncStatus, setSyncStatus] = useState("connecting");
  const ref = useRef(state),
    dirty = useRef(true),
    keyRef = useRef(syncKey),
    busy = useRef(false);
  const dispatch = useCallback((action) => {
    const next = reduceSession(ref.current, action);
    ref.current = next;
    dirty.current = true;
    setState(next);
    try {
      localStorage.setItem(STATE_KEY, JSON.stringify(next));
    } catch {
      setSyncStatus("storage-error");
    }
  }, []);
  const sync = useCallback(async (force = false) => {
    if (busy.current) return;
    busy.current = true;
    const key = keyRef.current,
      snapshot = ref.current;
    try {
      const saving = dirty.current || force;
      const r = await fetch("/api/sync", {
        method: saving ? "PUT" : "GET",
        headers: {
          Authorization: `Bearer ${key}`,
          ...(saving && { "Content-Type": "application/json" }),
        },
        body: saving ? JSON.stringify(snapshot) : undefined,
        signal: AbortSignal.timeout(10000),
      });
      if (!r.ok) throw new Error();
      const remote = await r.json();
      if (!validateState(remote) || key !== keyRef.current) return;
      const merged = mergeState(ref.current, remote);
      dirty.current = ref.current !== snapshot;
      ref.current = merged;
      setState(merged);
      localStorage.setItem(STATE_KEY, JSON.stringify(merged));
      setSyncStatus("saved");
    } catch {
      setSyncStatus("offline");
    } finally {
      busy.current = false;
    }
  }, []);
  useEffect(() => {
    keyRef.current = syncKey;
    sync();
    const timer = setInterval(() => sync(), 4000);
    const flush = () => {
      localStorage.setItem(STATE_KEY, JSON.stringify(ref.current));
      if (document.visibilityState === "hidden")
        fetch("/api/sync", {
          method: "PUT",
          headers: {
            Authorization: `Bearer ${keyRef.current}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(ref.current),
          keepalive: true,
        }).catch(() => {});
      else sync();
    };
    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", flush);
    return () => {
      clearInterval(timer);
      window.removeEventListener("pagehide", flush);
      document.removeEventListener("visibilitychange", flush);
    };
  }, [syncKey, sync]);
  const join = async (value) => {
    const key = value.toLowerCase().replace(/[\s-]/g, "");
    if (!/^[a-f0-9]{32}$/.test(key))
      throw new Error("请输入另一台设备上完整的 32 位同步码");
    const r = await fetch("/api/sync", {
      headers: { Authorization: `Bearer ${key}` },
      signal: AbortSignal.timeout(10000),
    });
    if (!r.ok) throw new Error("连接失败，请检查网络");
    const remote = await r.json();
    if (!validateState(remote)) throw new Error("同步数据无法读取");
    // Joining deliberately adopts the remote room, preventing a fresh device's seed queue from overwriting it.
    const adopted = Object.keys(remote.items).length ? remote : ref.current;
    keyRef.current = key;
    ref.current = adopted;
    dirty.current = true;
    localStorage.setItem(ROOM_KEY, key);
    localStorage.setItem(STATE_KEY, JSON.stringify(adopted));
    setState(adopted);
    setSyncKey(key);
    setSyncStatus("saved");
  };
  return { state, stateRef: ref, dispatch, syncKey, syncStatus, join, sync };
}
export function formatTime(value) {
  const s = Math.max(0, Math.floor(Number(value) || 0)),
    h = Math.floor(s / 3600),
    m = Math.floor((s % 3600) / 60);
  return h
    ? `${h}:${String(m).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`
    : `${String(m).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}
