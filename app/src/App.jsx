import { useEffect, useRef, useState } from "react";
import {
  ArrowsOut,
  ArrowsIn,
  ArrowsLeftRight,
  ArrowClockwise,
  Barbell,
  BookmarkSimple,
  CaretDown,
  CaretUp,
  Check,
  CloudCheck,
  CloudSlash,
  Copy,
  Devices,
  DotsSix,
  LinkSimple,
  ListBullets,
  Pause,
  Play,
  Plus,
  SpeakerHigh,
  SpeakerSlash,
  SpinnerGap,
  Trash,
  X,
} from "@phosphor-icons/react";
import { Player } from "./Player.jsx";
import { formatTime, useSession } from "./session.js";

const labels = { content: "内容", course: "课程" };
function usePrefs() {
  const defaults = {
    contentVolume: 0.8,
    courseVolume: 0.65,
    main: "content",
    pipSize: 0.32,
    x: 0.98,
    y: 0.03,
  };
  const [prefs, set] = useState(() => {
    try {
      return {
        ...defaults,
        ...JSON.parse(localStorage.getItem("banlian.prefs")),
      };
    } catch {
      return defaults;
    }
  });
  return [
    prefs,
    (p) =>
      set((v) => {
        const next = { ...v, ...p };
        localStorage.setItem("banlian.prefs", JSON.stringify(next));
        return next;
      }),
  ];
}
function IconButton({ label, children, className = "", ...props }) {
  return (
    <button
      className={`icon-button ${className}`}
      aria-label={label}
      title={label}
      {...props}
    >
      {children}
    </button>
  );
}
function Brand() {
  return (
    <div className="brand">
      <span className="brand-symbol">
        <Play weight="fill" size={23} />
      </span>
      <strong>伴练</strong>
      <span className="brand-caption">同时运动 · 同时学习</span>
    </div>
  );
}
function Cover({ item, ...props }) {
  return <img src={item.cover} alt="" draggable="false" {...props} />;
}

export function App() {
  const { state, stateRef, dispatch, syncKey, syncStatus, join, sync } =
    useSession();
  const [prefs, changePrefs] = usePrefs();
  const [tab, setTab] = useState(() =>
      window.matchMedia("(min-width: 768px)").matches ? "play" : "add",
    ),
    [queueKind, setQueueKind] = useState("course"),
    [queueOpen, setQueueOpen] = useState(false),
    [addKind, setAddKind] = useState("content"),
    [syncOpen, setSyncOpen] = useState(false);
  const [playing, setPlaying] = useState({ content: false, course: false }),
    [intent, setIntent] = useState({ content: false, course: false });
  const [message, setMessage] = useState(""),
    [fullscreen, setFullscreen] = useState(false);
  const controls = useRef({}),
    stage = useRef(null),
    playerPanel = useRef(null),
    messageTimer = useRef(null);
  const current = Object.fromEntries(
    ["content", "course"].map((k) => [
      k,
      state.items[state.active[k].id] || null,
    ]),
  );
  const notify = (text) => {
    setMessage(text);
    clearTimeout(messageTimer.current);
    messageTimer.current = setTimeout(() => setMessage(""), 4500);
  };
  useEffect(() => () => clearTimeout(messageTimer.current), []);
  useEffect(() => {
    const changed = () => setFullscreen(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", changed);
    return () => document.removeEventListener("fullscreenchange", changed);
  }, []);
  useEffect(() => {
    const save = () =>
      Object.values(controls.current).forEach((c) => c?.save());
    window.addEventListener("pagehide", save);
    return () => window.removeEventListener("pagehide", save);
  }, []);
  useEffect(() => {
    let lock;
    const keep = async () => {
      if (
        Object.values(playing).some(Boolean) &&
        document.visibilityState === "visible" &&
        navigator.wakeLock
      )
        try {
          lock = await navigator.wakeLock.request("screen");
        } catch {}
    };
    keep();
    document.addEventListener("visibilitychange", keep);
    return () => {
      lock?.release();
      document.removeEventListener("visibilitychange", keep);
    };
  }, [playing.content, playing.course]);
  const switchItem = (kind, id, shouldPlay = true) => {
    controls.current[kind]?.save();
    setIntent((v) => ({ ...v, [kind]: shouldPlay }));
    if (stateRef.current.active[kind].id === id) {
      if (shouldPlay) controls.current[kind]?.play();
    } else {
      controls.current[kind]?.pause();
      setPlaying((p) => ({ ...p, [kind]: false }));
      dispatch({ type: "select", kind, id });
    }
    setTab("play");
    setQueueOpen(false);
  };
  const showQueue = (kind) => {
    setQueueKind(kind);
    setQueueOpen(true);
    setTab("play");
  };
  const toggleAll = () => {
    const pause = Object.values(playing).some(Boolean);
    for (const k of ["content", "course"])
      if (current[k]) {
        if (pause) controls.current[k]?.pause();
        else controls.current[k]?.play();
      }
  };
  const full = async () => {
    if (document.fullscreenElement) await document.exitFullscreen();
    else if (playerPanel.current?.requestFullscreen)
      try {
        await playerPanel.current.requestFullscreen();
      } catch {
        notify("当前浏览器不支持全屏，可横屏观看");
      }
    else notify("可横屏观看，或将伴练添加到主屏幕");
  };
  const add = (item, kind, now) => {
    if (now || !stateRef.current.active[kind].id) {
      controls.current[kind]?.save();
      controls.current[kind]?.pause();
      setIntent((v) => ({ ...v, [kind]: !!now }));
    }
    dispatch({ type: "add", item, kind, now });
    if (now) setTab("play");
    notify(`已加入${labels[kind]}队列${now ? "，准备播放" : ""}`);
  };
  const ended = (kind, id, duration) => {
    setPlaying((p) => ({ ...p, [kind]: false }));
    setIntent((v) => ({ ...v, [kind]: true }));
    dispatch({ type: "ended", kind, id, duration });
    if (!stateRef.current.active[kind].id)
      notify(`${labels[kind]}队列已播完，另一边继续播放`);
  };
  const remove = (kind, id) => {
    if (stateRef.current.active[kind].id === id) {
      controls.current[kind]?.save();
      controls.current[kind]?.pause();
      setIntent((v) => ({ ...v, [kind]: false }));
    }
    dispatch({ type: "remove", kind, id });
    notify("已从队列移除，观看进度仍保留");
  };
  const movePip = (event) => {
    if (event.button !== 0) return;
    event.preventDefault();
    const handle = event.currentTarget;
    handle.setPointerCapture(event.pointerId);
    const bounds = stage.current.getBoundingClientRect(),
      pip = handle.closest(".video-tile").getBoundingClientRect();
    const startX = event.clientX,
      startY = event.clientY,
      left = pip.left - bounds.left,
      top = pip.top - bounds.top;
    const move = (e) =>
      changePrefs({
        x: Math.max(
          0,
          Math.min(
            1,
            (left + e.clientX - startX) / Math.max(1, bounds.width - pip.width),
          ),
        ),
        y: Math.max(
          0,
          Math.min(
            1,
            (top + e.clientY - startY) /
              Math.max(1, bounds.height - pip.height),
          ),
        ),
      });
    const up = () => {
      handle.removeEventListener("pointermove", move);
      handle.removeEventListener("pointerup", up);
      handle.removeEventListener("pointercancel", up);
    };
    handle.addEventListener("pointermove", move);
    handle.addEventListener("pointerup", up);
    handle.addEventListener("pointercancel", up);
  };
  const both = !!current.content && !!current.course,
    mainKind = both ? prefs.main : current.content ? "content" : "course";
  return (
    <main className={`app-shell mobile-${tab}`}>
      <header className="app-header">
        <Brand />
        <div className="header-actions">
          <span
            className={`sync-status ${syncStatus === "saved" ? "" : "muted"}`}
          >
            {syncStatus === "saved" ? (
              <CloudCheck size={17} />
            ) : (
              <CloudSlash size={17} />
            )}
            <span>
              {syncStatus === "saved"
                ? "进度已同步"
                : syncStatus === "connecting"
                  ? "正在连接"
                  : "已保存在本机"}
            </span>
          </span>
          <button className="quiet-button" onClick={() => setSyncOpen(true)}>
            <Devices size={20} />
            <span>设备同步</span>
          </button>
        </div>
      </header>
      <div className="workspace">
        <aside className="composer-panel">
          <div className="eyebrow">边练，边发现</div>
          <h1>{addKind === "content" ? "今晚想听什么" : "今天想练什么"}</h1>
          <div className="segmented add-kind">
            {["content", "course"].map((k) => (
              <button
                key={k}
                className={addKind === k ? "selected" : ""}
                onClick={() => setAddKind(k)}
              >
                {k === "content" ? (
                  <BookmarkSimple size={17} />
                ) : (
                  <Barbell size={17} />
                )}
                添加{labels[k]}
              </button>
            ))}
          </div>
          <Composer kind={addKind} onAdd={add} notify={notify} />
          {current.content && (
            <button
              className="continue-button"
              onClick={() => {
                setTab("play");
                for (const k of ["content", "course"])
                  if (current[k]) controls.current[k]?.play();
              }}
            >
              <Play size={21} weight="fill" />
              <span>
                <strong>
                  {state.progress[current.content.id]?.position
                    ? `继续上次内容 ${formatTime(state.progress[current.content.id].position)}`
                    : "开始今天的伴练"}
                </strong>
                <small>{current.content.title}</small>
              </span>
              <CaretDown size={16} className="rotate-left" />
            </button>
          )}
          <div className="queue-shortcuts">
            <button onClick={() => showQueue("content")}>
              <ListBullets size={22} />
              <span>内容队列</span>
              <small>{state.queues.content.ids.length}</small>
            </button>
            <button onClick={() => showQueue("course")}>
              <Barbell size={22} />
              <span>课程队列</span>
              <small>{state.queues.course.ids.length}</small>
            </button>
          </div>
          <p className="composer-note">
            课程原声完整保留
            <br />
            教练的动作提醒与呼吸指导，一句不漏。
          </p>
        </aside>
        <section
          className={`player-panel ${queueOpen ? "queue-is-open" : ""}`}
          ref={playerPanel}
          aria-label="伴练播放器"
        >
          <div className="player-toolbar">
            <span className="session-label">
              <span className="live-dot" />
              {Object.values(playing).some(Boolean)
                ? "正在伴练"
                : "准备好，就开始"}
            </span>
            <div>
              <button
                className="quiet-button"
                disabled={!both}
                onClick={() =>
                  changePrefs({
                    main: prefs.main === "content" ? "course" : "content",
                  })
                }
              >
                <ArrowsLeftRight size={18} />
                <span>画面互换</span>
              </button>
              <IconButton
                label={fullscreen ? "退出全屏" : "全屏观看"}
                onClick={full}
              >
                {fullscreen ? <ArrowsIn size={19} /> : <ArrowsOut size={19} />}
              </IconButton>
            </div>
          </div>
          <div
            className={`stage ${both ? "has-pip" : "single-video"}`}
            ref={stage}
          >
            {["content", "course"].map(
              (kind) =>
                current[kind] && (
                  <div
                    key={kind}
                    data-kind={kind}
                    className={`video-tile ${mainKind === kind ? "main-video" : "pip-video"}`}
                    style={
                      mainKind === kind
                        ? undefined
                        : {
                            width: `${prefs.pipSize * 100}%`,
                            left: `${prefs.x * (1 - prefs.pipSize) * 100}%`,
                            top: `${prefs.y * Math.max(0, 1 - prefs.pipSize * 1.2) * 100}%`,
                          }
                    }
                  >
                    {mainKind !== kind && (
                      <div className="pip-toolbar">
                        <button
                          className="drag-handle"
                          aria-label="拖动小窗"
                          onPointerDown={movePip}
                        >
                          <DotsSix size={20} />
                        </button>
                        <span>
                          {kind === "course" ? "完整原声" : "学习内容"}
                        </span>
                        <button
                          aria-label="调整小窗大小"
                          title="调整小窗大小"
                          onClick={() =>
                            changePrefs({
                              pipSize:
                                prefs.pipSize < 0.35
                                  ? 0.42
                                  : prefs.pipSize < 0.45
                                    ? 0.5
                                    : 0.3,
                            })
                          }
                        >
                          <ArrowsOut size={16} />
                        </button>
                        <button
                          aria-label="互换大小画面"
                          onClick={() => changePrefs({ main: kind })}
                        >
                          <ArrowsLeftRight size={16} />
                        </button>
                      </div>
                    )}
                    <Player
                      key={current[kind].id}
                      ref={(api) => {
                        controls.current[kind] = api;
                      }}
                      item={current[kind]}
                      progress={state.progress[current[kind].id]}
                      volume={prefs[`${kind}Volume`]}
                      autoPlay={intent[kind]}
                      onProgress={(position, duration, completed) =>
                        dispatch({
                          type: "progress",
                          id: current[kind].id,
                          position,
                          duration,
                          completed,
                        })
                      }
                      onEnded={(duration) =>
                        ended(kind, current[kind].id, duration)
                      }
                      onPlaying={(value) =>
                        setPlaying((p) =>
                          p[kind] === value ? p : { ...p, [kind]: value },
                        )
                      }
                    />
                  </div>
                ),
            )}
            {!current.content && !current.course && (
              <div className="stage-empty">
                <Play size={40} weight="fill" />
                <h2>留一点时间，给身体和好内容</h2>
                <p>添加学习内容或锻炼课程，就能开始。</p>
                <button
                  className="primary-button"
                  onClick={() => {
                    setTab("add");
                    document.querySelector("#video-link")?.focus();
                  }}
                >
                  <Plus size={18} />
                  添加视频
                </button>
              </div>
            )}
          </div>
          <div className="playback-shelf">
            <div className="shelf-heading">
              <button
                className="quiet-button"
                onClick={toggleAll}
                disabled={!current.content && !current.course}
              >
                {Object.values(playing).some(Boolean) ? (
                  <Pause weight="fill" size={17} />
                ) : (
                  <Play weight="fill" size={17} />
                )}
                {Object.values(playing).some(Boolean) ? "一起暂停" : "一起播放"}
              </button>
              <button
                className={`quiet-button ${queueOpen ? "amber" : ""}`}
                onClick={() => {
                  setQueueOpen(!queueOpen);
                  setQueueKind("course");
                }}
              >
                <ListBullets size={18} />
                播放队列
                <span className="count-badge">
                  {state.queues.content.ids.length +
                    state.queues.course.ids.length}
                </span>
              </button>
            </div>
            {["content", "course"].map((kind) => (
              <Track
                key={kind}
                kind={kind}
                item={current[kind]}
                progress={current[kind] && state.progress[current[kind].id]}
                playing={playing[kind]}
                volume={prefs[`${kind}Volume`]}
                onVolume={(value) => changePrefs({ [`${kind}Volume`]: value })}
                onToggle={() => controls.current[kind]?.toggle()}
                onSeek={(value) => controls.current[kind]?.seek(value)}
                onQueue={() => showQueue(kind)}
              />
            ))}
            <div className="player-footnote">
              <BookmarkSimple size={15} />
              <span>切换时保留另一边的进度 · 队列播完后，另一边继续</span>
              <span className="quality-note">B站公开源 · 自动可用画质</span>
            </div>
          </div>
          {queueOpen && (
            <div className="queue-drawer" role="dialog" aria-label="播放队列">
              <div className="drawer-handle" />
              <div className="drawer-header">
                <div className="segmented">
                  {["content", "course"].map((k) => (
                    <button
                      key={k}
                      className={queueKind === k ? "selected" : ""}
                      onClick={() => setQueueKind(k)}
                    >
                      {labels[k]}队列 <span>{state.queues[k].ids.length}</span>
                    </button>
                  ))}
                </div>
                <IconButton
                  label="关闭队列"
                  onClick={() => setQueueOpen(false)}
                >
                  <X size={21} />
                </IconButton>
              </div>
              <Queue
                kind={queueKind}
                state={state}
                onSelect={switchItem}
                onRemove={remove}
                onMove={(kind, id, direction) =>
                  dispatch({ type: "move", kind, id, direction })
                }
              />
              <button
                className="add-queue-button"
                onClick={() => {
                  setAddKind(queueKind);
                  setTab("add");
                  setQueueOpen(false);
                  setTimeout(
                    () => document.querySelector("#video-link")?.focus(),
                    0,
                  );
                }}
              >
                <Plus size={22} />
                添加{labels[queueKind]}
              </button>
              <p className="drawer-note">随时替换这一边，另一边保持播放。</p>
            </div>
          )}
        </section>
      </div>
      <nav className="mobile-nav" aria-label="主导航">
        <button
          className={tab === "add" ? "active" : ""}
          onClick={() => {
            setTab("add");
            setQueueOpen(false);
          }}
        >
          <Plus size={22} />
          添加
        </button>
        <button
          className={tab === "play" && !queueOpen ? "active" : ""}
          onClick={() => {
            setTab("play");
            setQueueOpen(false);
          }}
        >
          <Play size={22} weight={tab === "play" ? "fill" : "regular"} />
          伴练
        </button>
        <button
          className={queueOpen ? "active" : ""}
          onClick={() => showQueue(queueKind)}
        >
          <ListBullets size={22} />
          队列
        </button>
      </nav>
      {message && (
        <div className="toast" role="status">
          <Check size={18} />
          {message}
        </div>
      )}
      {syncOpen && (
        <SyncDialog
          syncKey={syncKey}
          syncStatus={syncStatus}
          join={join}
          onClose={() => setSyncOpen(false)}
          notify={notify}
          onRefresh={() => sync(true)}
        />
      )}
    </main>
  );
}

function Composer({ kind, onAdd, notify }) {
  const [input, setInput] = useState(""),
    [preview, setPreview] = useState(null),
    [loading, setLoading] = useState(false),
    [error, setError] = useState("");
  const controller = useRef(null);
  useEffect(() => () => controller.current?.abort(), []);
  const parse = async (e) => {
    e?.preventDefault();
    controller.current?.abort();
    const c = new AbortController();
    controller.current = c;
    setLoading(true);
    setError("");
    setPreview(null);
    try {
      const r = await fetch("/api/resolve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: input.trim() }),
        signal: c.signal,
      });
      const value = await r.json();
      if (!r.ok) throw new Error(value.error || "链接识别失败");
      setPreview(value);
    } catch (e) {
      if (e.name !== "AbortError")
        setError(e.message || "无法连接，请稍后重试");
    } finally {
      if (!c.signal.aborted) setLoading(false);
    }
  };
  return (
    <div className="composer">
      <form onSubmit={parse}>
        <label htmlFor="video-link">
          <LinkSimple size={21} />
          粘贴B站分享链接
        </label>
        <div className="link-field">
          <input
            id="video-link"
            value={input}
            type="text"
            inputMode="url"
            autoComplete="off"
            spellCheck="false"
            placeholder="视频链接、b23 短链或 BV 号"
            onChange={(e) => {
              controller.current?.abort();
              setLoading(false);
              setInput(e.target.value);
              setPreview(null);
              setError("");
            }}
          />
          {input && (
            <IconButton
              label="清空链接"
              onClick={() => {
                controller.current?.abort();
                setLoading(false);
                setInput("");
                setPreview(null);
                setError("");
              }}
              type="button"
            >
              <X size={16} />
            </IconButton>
          )}
        </div>
        <button
          className="parse-button"
          type="submit"
          disabled={!input.trim() || loading}
        >
          {loading ? (
            <SpinnerGap className="spin" size={17} />
          ) : (
            <LinkSimple size={17} />
          )}
          {loading ? "正在识别视频" : "识别链接"}
        </button>
      </form>
      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}
      {preview ? (
        <div className="parsed-preview">
          <Cover item={preview} />
          <h2>{preview.title}</h2>
          <p>
            {preview.author} · {formatTime(preview.duration)}
          </p>
          <button
            className="primary-button"
            onClick={() => {
              onAdd(preview, kind, false);
              setPreview(null);
              setInput("");
            }}
          >
            <Plus size={20} />
            加入{labels[kind]}队列
          </button>
          <button
            className="secondary-button"
            onClick={() => {
              onAdd(preview, kind, true);
              setPreview(null);
              setInput("");
            }}
          >
            <Play size={17} weight="fill" />
            加入并立即切换
          </button>
        </div>
      ) : (
        <div className="composer-placeholder">
          <img
            src="/covers/BV1GQgg6yEy5.jpg"
            alt="对话曹原：AI for Science 视频封面"
          />
          <h2>好内容，和身体一起充电</h2>
          <p>
            粘贴链接后预览，再加入队列。
            <br />
            课程和学习内容，都可以随时更换。
          </p>
          <button
            className="text-button"
            onClick={() => {
              setInput("https://www.bilibili.com/video/BV1GQgg6yEy5/");
              setError("");
              notify("已填入测试播客，点击“识别链接”即可添加");
            }}
          >
            试试这期 AI 视频播客
          </button>
        </div>
      )}
    </div>
  );
}
function Track({
  kind,
  item,
  progress,
  playing,
  volume,
  onVolume,
  onToggle,
  onSeek,
  onQueue,
}) {
  const duration = progress?.duration || item?.duration || 0,
    position = progress?.position || 0;
  return (
    <div className={`track-row ${item ? "" : "empty-track"}`}>
      <IconButton
        label={`${playing ? "暂停" : "播放"}${labels[kind]}`}
        className="play-round"
        onClick={onToggle}
        disabled={!item}
      >
        {playing ? (
          <Pause size={22} weight="fill" />
        ) : (
          <Play size={22} weight="fill" />
        )}
      </IconButton>
      <div className="track-main">
        <div className="track-caption">
          <strong>{labels[kind]}</strong>
          <span className="track-title" title={item?.title}>
            {item?.title || "队列已播完，可随时添加"}
          </span>
          <span className="track-time">
            {formatTime(position)}
            <span> / {formatTime(duration)}</span>
          </span>
        </div>
        <input
          className="timeline"
          aria-label={`${labels[kind]}播放进度`}
          type="range"
          min="0"
          max={Math.max(duration, 1)}
          step="1"
          value={Math.min(position, duration)}
          onChange={(e) => onSeek(Number(e.target.value))}
          disabled={!item}
          style={{
            "--fill": `${duration ? Math.min((position / duration) * 100, 100) : 0}%`,
          }}
        />
      </div>
      <div className="volume-control">
        <IconButton
          label={`${volume ? "静音" : "恢复"}${labels[kind]}`}
          onClick={() => onVolume(volume ? 0 : 0.7)}
        >
          {volume ? <SpeakerHigh size={21} /> : <SpeakerSlash size={21} />}
        </IconButton>
        <input
          type="range"
          aria-label={`${labels[kind]}音量`}
          min="0"
          max="1"
          step="0.01"
          value={volume}
          onChange={(e) => onVolume(Number(e.target.value))}
        />
      </div>
      <button className="switch-button" onClick={onQueue}>
        <ArrowsLeftRight size={20} />
        <span>换{labels[kind]}</span>
      </button>
    </div>
  );
}
function Queue({ kind, state, onSelect, onRemove, onMove }) {
  const ids = state.queues[kind].ids;
  return (
    <div className="queue-list">
      {ids.length ? (
        ids.map((id, index) => {
          const item = state.items[id],
            p = state.progress[id],
            active = state.active[kind].id === id;
          return (
            <div key={id} className={`queue-item ${active ? "current" : ""}`}>
              <button
                className="queue-item-main"
                onClick={() => onSelect(kind, id)}
              >
                <Cover item={item} />
                <span>
                  <strong>{item.title}</strong>
                  <small>
                    {p?.completed
                      ? "已完成 · 可重播"
                      : p?.position
                        ? `已${kind === "content" ? "听" : "练"} ${formatTime(p.position)} / ${formatTime(p.duration)}`
                        : formatTime(item.duration)}
                  </small>
                </span>
                {active ? (
                  <SpeakerHigh size={17} className="amber" />
                ) : (
                  <Play weight="fill" size={16} />
                )}
              </button>
              <div className="queue-item-actions">
                <IconButton
                  label={`上移${item.title}`}
                  disabled={index === 0}
                  onClick={() => onMove(kind, id, -1)}
                >
                  <CaretUp size={16} />
                </IconButton>
                <IconButton
                  label={`下移${item.title}`}
                  disabled={index === ids.length - 1}
                  onClick={() => onMove(kind, id, 1)}
                >
                  <CaretDown size={16} />
                </IconButton>
                <IconButton
                  label={`移除${item.title}`}
                  onClick={() => onRemove(kind, id)}
                >
                  <Trash size={16} />
                </IconButton>
              </div>
            </div>
          );
        })
      ) : (
        <div className="queue-empty">
          <ListBullets size={30} />
          <p>这里还没有{labels[kind]}</p>
          <small>添加一条视频，就可以接着播放。</small>
        </div>
      )}
    </div>
  );
}
function SyncDialog({ syncKey, syncStatus, join, onClose, notify, onRefresh }) {
  const [value, setValue] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [revealed, setRevealed] = useState(false);
  const dialog = useRef(null);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(syncKey);
      notify("同步码已复制，在另一台设备输入即可");
    } catch {
      setRevealed(true);
      notify("请长按同步码复制");
    }
  };
  return (
    <dialog
      ref={dialog}
      className="sync-dialog"
      onCancel={onClose}
      onClick={(e) => e.target === dialog.current && onClose()}
    >
      <div className="dialog-heading">
        <h2>
          <Devices size={25} />
          让进度跟着你走
        </h2>
        <IconButton label="关闭同步设置" onClick={onClose}>
          <X size={21} />
        </IconButton>
      </div>
      <p>
        在安卓手机和 iPad
        打开同一个伴练网址，再输入相同的同步码。队列和观看进度会自动保存。
      </p>
      <div className="sync-code">
        <span>这台设备的同步码</span>
        <button onClick={() => setRevealed(!revealed)} className="code-value">
          {revealed ? syncKey.match(/.{1,8}/g).join(" ") : "点击显示同步码"}
        </button>
        <button className="secondary-button" onClick={copy}>
          <Copy size={17} />
          复制同步码
        </button>
      </div>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError("");
          try {
            await join(value);
            notify("已连接同步空间");
            onClose();
          } catch (e) {
            setError(e.message);
          } finally {
            setBusy(false);
          }
        }}
      >
        <label htmlFor="sync-code">连接另一台设备</label>
        <input
          id="sync-code"
          value={value}
          autoComplete="off"
          spellCheck="false"
          onChange={(e) => setValue(e.target.value)}
          placeholder="粘贴另一台设备的同步码"
        />
        <small>连接后，这台设备会使用对方的队列与进度。</small>
        {error && (
          <p className="field-error" role="alert">
            {error}
          </p>
        )}
        <button className="primary-button" disabled={busy || !value.trim()}>
          {busy ? (
            <SpinnerGap className="spin" size={18} />
          ) : (
            <Devices size={18} />
          )}
          {busy ? "正在连接" : "连接并同步"}
        </button>
      </form>
      <p className="dialog-footnote">
        {syncStatus === "saved"
          ? "已连接服务器，进度每隔几秒自动同步。"
          : "当前进度已保存在本机，服务器连接后会自动同步。"}
        同步码相当于这个空间的钥匙，请只在自己的设备间使用。
      </p>
      <button
        className="text-button"
        onClick={() => {
          onRefresh();
          notify("正在同步最新进度");
        }}
      >
        <ArrowClockwise size={16} />
        立即同步
      </button>
    </dialog>
  );
}
