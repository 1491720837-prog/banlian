import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  ArrowsOut,
  ArrowsIn,
  ArrowsLeftRight,
  ArrowClockwise,
  BookmarkSimple,
  Check,
  CloudCheck,
  CloudSlash,
  Copy,
  Devices,
  DotsSix,
  DotsThree,
  Minus,
  ListBullets,
  Pause,
  Play,
  Plus,
  SpeakerHigh,
  SpeakerSlash,
  SpinnerGap,
  X,
} from "@phosphor-icons/react";
import {
  BilibiliPlayer,
  BookmarkDialog,
  isBilibili,
  isBilibiliLink,
} from "./BilibiliPlayer.jsx";
import { Player } from "./Player.jsx";
import { Queue } from "./Queue.jsx";
import { PipFrame } from "./PipFrame.jsx";
import {
  removeCourseFile,
  saveCourseFile,
  useCourseFile,
} from "./useCourseFile.js";
import { useImmersive } from "./useImmersive.js";
import { formatTime, useSession } from "./session.js";

const labels = { content: "内容", course: "课程" };
const compactQueueQuery = "(max-width: 767px), (max-width: 1000px) and (max-height: 600px)";
const caoyuanDirect =
  "https://oss.cyzone.cn/2026/0820/ecc3b5922d1889fa586bda4eec17b10d.mp4";
function usePrefs() {
  const defaults = {
    contentVolume: 0.8,
    courseVolume: 0.65,
    contentRate: 1,
    courseRate: 1,
    contentStartMuted: false,
    courseStartMuted: false,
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
        <img src="/icons/brand-symbol.svg" alt="" />
      </span>
      <strong>伴练</strong>
    </div>
  );
}
export function App() {
  const { state, stateRef, dispatch, syncKey, syncStatus, join, sync } =
    useSession();
  const [prefs, changePrefs] = usePrefs();
  const [compact, setCompact] = useState(() => matchMedia(compactQueueQuery).matches);
  const [queueKind, setQueueKind] = useState("content"),
    [queueOpen, setQueueOpen] = useState(() => !matchMedia(compactQueueQuery).matches),
    [addExpanded, setAddExpanded] = useState(false),
    [syncOpen, setSyncOpen] = useState(false);
  const [playing, setPlaying] = useState({ content: false, course: false }),
    [intent, setIntent] = useState({ content: false, course: false });
  const [message, setMessage] = useState("");
  const [bookmark, setBookmark] = useState(null);
  const [loadingAlternative, setLoadingAlternative] = useState(false);
  const controls = useRef({}),
    stage = useRef(null),
    shell = useRef(null),
    queueToggle = useRef(null),
    sheetGrip = useRef(null),
    queueBeforeFullscreen = useRef(null),
    sheetSwipeStart = useRef(null),
    messageTimer = useRef(null),
    courseFileInput = useRef(null),
    fileTarget = useRef(null);
  const immersive = useImmersive(shell, true);
  const { fullscreen, controlsVisible } = immersive;
  useEffect(() => {
    const query = matchMedia(compactQueueQuery);
    const update = () => setCompact(query.matches);
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  useLayoutEffect(() => {
    if (fullscreen) {
      queueBeforeFullscreen.current = queueOpen;
      setQueueOpen(false);
    } else if (queueBeforeFullscreen.current !== null) {
      setQueueOpen(queueBeforeFullscreen.current);
      queueBeforeFullscreen.current = null;
    }
    // The queue's presentation on entering/exiting fullscreen is independent
    // of the user's subsequent queue toggles while fullscreen is active.
  }, [fullscreen]);
  useEffect(() => {
    if (compact && queueOpen) sheetGrip.current?.focus();
  }, [compact, queueOpen]);
  const current = Object.fromEntries(
    ["content", "course"].map((k) => [
      k,
      state.items[state.active[k].id] || null,
    ]),
  );
  const fileCourseId = isBilibili(current.course) ? current.course.id : null;
  const courseFile = useCourseFile(fileCourseId);
  const isEmbedded = (kind) =>
    isBilibili(current[kind]) && (kind !== "course" || !courseFile.url);

  const notify = (text) => {
    setMessage(text);
    clearTimeout(messageTimer.current);
    messageTimer.current = setTimeout(() => setMessage(""), 4500);
  };
  useEffect(() => () => clearTimeout(messageTimer.current), []);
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
    if (stateRef.current.items[id]?.provider === "web") {
      window.open(
        stateRef.current.items[id].source,
        "_blank",
        "noopener,noreferrer",
      );
      return;
    }
    controls.current[kind]?.save();
    setIntent((v) => ({ ...v, [kind]: shouldPlay }));
    if (stateRef.current.active[kind].id === id) {
      if (shouldPlay) controls.current[kind]?.play();
    } else {
      controls.current[kind]?.pause();
      setPlaying((p) => ({ ...p, [kind]: false }));
      dispatch({ type: "select", kind, id });
    }
    if (compact) closeQueue();
  };
  const closeQueue = () => {
    setQueueOpen(false);
    setAddExpanded(false);
    if (fullscreen) immersive.reveal();
    requestAnimationFrame(() => queueToggle.current?.focus());
  };
  const showQueue = (kind, expandAdd = false) => {
    if (kind && kind !== queueKind) {
      setQueueKind(kind);
      setAddExpanded(false);
    }
    setQueueOpen(true);
    if (expandAdd) setAddExpanded(true);
    if (fullscreen) immersive.reveal();
  };
  useEffect(() => {
    if (!queueOpen) return;
    const escape = (e) => {
      if (e.key === "Escape" && !e.defaultPrevented && !e.target.closest?.("dialog")) {
        e.preventDefault();
        closeQueue();
      }
    };
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, [queueOpen, fullscreen]);
  const toggleAll = () => {
    const pause = Object.values(playing).some(Boolean);
    for (const k of ["content", "course"])
      if (current[k] && !isEmbedded(k)) {
        if (pause) controls.current[k]?.pause();
        else controls.current[k]?.play();
      }
  };
  const full = immersive.toggle;
  const add = (item, kind, now) => {
    if (now || !stateRef.current.active[kind].id) {
      controls.current[kind]?.save();
      controls.current[kind]?.pause();
      setIntent((v) => ({ ...v, [kind]: !!now }));
    }
    dispatch({ type: "add", item, kind, now });
    notify(`已加入${labels[kind]}队列${now ? "，准备播放" : ""}`);
  };
  const chooseCourseFile = () => {
    fileTarget.current = fileCourseId;
    courseFileInput.current?.click();
  };
  const attachCourseFile = async (event) => {
    const file = event.target.files?.[0];
    const id = fileTarget.current;
    event.target.value = "";
    if (!file || !id) return;
    if (!/\.mp4$/i.test(file.name) || !file.size) {
      notify("请选择可播放的 MP4 视频文件");
      return;
    }
    try {
      await saveCourseFile(id, file);
      if (stateRef.current.active.course.id === id) {
        setIntent((previous) => ({ ...previous, course: false }));
        courseFile.refresh();
      }
      notify("训练文件已保存在本机");
    } catch {
      notify("保存失败，请检查浏览器存储空间");
    }
  };
  const restoreCourseEmbed = async () => {
    const id = fileCourseId;
    if (!id) return;
    try {
      await removeCourseFile(id);
      if (stateRef.current.active.course.id === id) {
        controls.current.course?.pause();
        setPlaying((previous) => ({ ...previous, course: false }));
        setIntent((previous) => ({ ...previous, course: false }));
        courseFile.refresh();
      }
      notify("已恢复 B 站课程");
    } catch {
      notify("暂时无法移除本机文件");
    }
  };

  const openSpeedAlternative = async (original) => {
    setLoadingAlternative(true);
    try {
      const response = await fetch("/api/resolve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: caoyuanDirect }),
        signal: AbortSignal.timeout(15000),
      });
      const video = await response.json();
      if (!response.ok || video.provider !== "direct") throw new Error();
      const activeId = stateRef.current.active.content.id;
      add(
        {
          ...video,
          title: `${original.title} · 可倍速版`,
          author: "硅谷101",
          cover: original.cover,
        },
        "content",
        activeId === original.id,
      );
    } catch {
      notify("可倍速版暂时无法连接，请稍后重试");
    } finally {
      setLoadingAlternative(false);
    }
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
  const bothNative = ["content", "course"].every(
    (kind) => current[kind] && !isEmbedded(kind),
  );
  const both = !!current.content && !!current.course,
    mainKind = both ? prefs.main : current.content ? "content" : "course";
  return (
    <main
      className={`app-shell ${fullscreen ? "immersive-active" : ""}`}
      ref={shell}
    >
      <header className="app-header" inert={compact && queueOpen ? true : undefined}>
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
      <div className={`workspace ${queueOpen ? "queue-is-open" : ""}`}>
        {compact && queueOpen && (
          <div className="queue-scrim" onClick={closeQueue} aria-hidden="true" />
        )}
        <aside
          id="playback-queue"
          className={`queue-panel ${addExpanded ? "is-adding" : ""}`}
          hidden={!queueOpen}
          role={compact ? "dialog" : undefined}
          aria-label="播放队列"
          aria-modal={compact && queueOpen ? true : undefined}
        >
          <button
            type="button"
            className="sheet-grip"
            ref={sheetGrip}
            aria-label="收起队列"
            title="下滑或点击收起"
            onPointerDown={(e) => {
              sheetSwipeStart.current = e.clientY;
              e.currentTarget.setPointerCapture(e.pointerId);
            }}
            onPointerUp={(e) => {
              if (sheetSwipeStart.current !== null) {
                const distance = e.clientY - sheetSwipeStart.current;
                if (distance > 44 || Math.abs(distance) < 10) closeQueue();
              }
              sheetSwipeStart.current = null;
            }}
            onPointerCancel={() => { sheetSwipeStart.current = null; }}
            onClick={(e) => {
              if (e.detail === 0) closeQueue();
            }}
          />
          <div className="drawer-header">
            <div className="segmented">
              {["content", "course"].map((kind) => (
                <button
                  key={kind}
                  className={queueKind === kind ? "selected" : ""}
                  aria-pressed={queueKind === kind}
                  onClick={() => {
                    if (queueKind !== kind) {
                      setQueueKind(kind);
                      setAddExpanded(false);
                    }
                  }}
                >
                  {labels[kind]}队列 <span>{state.queues[kind].ids.length}</span>
                </button>
              ))}
            </div>
          </div>
          <div className="queue-scroll">
            <Queue
              key={queueKind}
              kind={queueKind}
              state={state}
              onSelect={switchItem}
              onRemove={remove}
              onReorder={(kind, ids) => dispatch({ type: "reorder", kind, ids })}
            />
            <button
              className="add-queue-button"
              aria-expanded={addExpanded}
              aria-controls="add-video"
              onClick={() => setAddExpanded(!addExpanded)}
            >
              {addExpanded ? <Minus size={18} /> : <Plus size={20} />}
              {addExpanded ? "收起添加" : `添加${labels[queueKind]}`}
            </button>
            {addExpanded && (
              <div id="add-video">
                <Composer
                  key={queueKind}
                  kind={queueKind}
                  onAdd={(item, kind, now) => {
                    add(item, kind, now);
                    setAddExpanded(false);
                  }}
                  notify={notify}
                />
              </div>
            )}
          </div>
        </aside>
        <section
          className={`player-panel ${fullscreen ? "is-fullscreen" : ""} ${fullscreen && !controlsVisible && !queueOpen ? "immersive-controls-hidden" : ""}`}
          inert={compact && queueOpen ? true : undefined}
          aria-label="伴练播放器"
          tabIndex={-1}
          onClick={(event) => {
            if (
              fullscreen &&
              !event.target.closest(
                ".pip-toolbar,.main-video-tools,.pip-resize-corner,.video-popover",
              )
            )
              immersive.reveal();
          }}
          onPointerDownCapture={(e) => {
            if (fullscreen && e.target.closest("button,input,select,a"))
              immersive.interact();
          }}
          onPointerUpCapture={() => {
            if (fullscreen) immersive.release();
          }}
          onPointerCancelCapture={() => {
            if (fullscreen) immersive.release();
          }}
          onFocusCapture={(e) => {
            if (
              fullscreen &&
              e.target.matches("button,input,select,a") &&
              !e.target.closest(
                ".pip-toolbar,.main-video-tools,.pip-resize-corner,.video-popover",
              )
            )
              immersive.reveal();
          }}
        >
          <div className="player-toolbar">
            <button
              ref={queueToggle}
              className="quiet-button queue-toggle"
              aria-label={queueOpen ? "收起播放队列" : "展开播放队列"}
              aria-controls="playback-queue"
              aria-expanded={queueOpen}
              onClick={() => queueOpen ? closeQueue() : showQueue()}
            >
              <ListBullets size={20} />
              <span>播放队列</span>
            </button>
            <div className="toolbar-actions">
              {bothNative && (
                <IconButton
                  label={Object.values(playing).some(Boolean) ? "一起暂停" : "一起播放"}
                  onClick={toggleAll}
                >
                  {Object.values(playing).some(Boolean) ? <Pause size={18} weight="fill" /> : <Play size={18} weight="fill" />}
                </IconButton>
              )}
              <IconButton
                label="画面互换"
                disabled={!both}
                onClick={() =>
                  changePrefs({ main: prefs.main === "content" ? "course" : "content" })
                }
              >
                <ArrowsLeftRight size={20} />
              </IconButton>
              <IconButton
                label={fullscreen ? "退出全屏" : "全屏观看"}
                onClick={full}
              >
                {fullscreen ? <ArrowsIn size={20} /> : <ArrowsOut size={20} />}
              </IconButton>
            </div>
          </div>
          <input
            ref={courseFileInput}
            type="file"
            accept="video/mp4,.mp4"
            hidden
            aria-label="选择本机训练视频文件"
            onChange={attachCourseFile}
          />
          <div
            className={`stage ${both ? "has-pip" : "single-video"}`}
            ref={stage}
          >
            {["content", "course"].map(
              (kind) =>
                current[kind] && (
                  <PipFrame
                    key={kind}
                    kind={kind}
                    active={mainKind !== kind}
                    stageRef={stage}
                    immersive={fullscreen}
                    prefs={prefs}
                    onChange={changePrefs}
                  >
                    <div
                      className={
                        mainKind !== kind ? "pip-toolbar" : "main-video-tools"
                      }
                    >
                      {mainKind !== kind && (
                        <button
                          className="drag-handle"
                          aria-label="拖动小窗"
                          title="拖动小窗，也可在这条工具栏上双指缩放"
                          data-pip-move
                        >
                          <DotsSix size={20} />
                        </button>
                      )}
                      <VideoVolume
                        kind={kind}
                        embedded={isEmbedded(kind)}
                        startMuted={prefs[`${kind}StartMuted`]}
                        onStartMuted={(value) =>
                          changePrefs({ [`${kind}StartMuted`]: value })
                        }
                        volume={prefs[`${kind}Volume`]}
                        onVolume={(value) =>
                          changePrefs({ [`${kind}Volume`]: value })
                        }
                      />
                      {isEmbedded(kind) && (
                        <IconButton
                          className="video-bookmark"
                          label={`记录${labels[kind]}进度`}
                          onClick={() => setBookmark(current[kind])}
                        >
                          <BookmarkSimple size={17} />
                        </IconButton>
                      )}
                      <VideoOptions
                        key={current[kind].id}
                        kind={kind}
                        embedded={isEmbedded(kind)}
                        item={current[kind]}
                        progress={state.progress[current[kind].id]}
                        playing={playing[kind]}
                        rate={prefs[`${kind}Rate`]}
                        onRate={(rate) => changePrefs({ [`${kind}Rate`]: rate })}
                        onToggle={() => controls.current[kind]?.toggle()}
                        onSeek={(value) => controls.current[kind]?.seek(value)}
                        onContinue={() => controls.current[kind]?.play()}
                        onSpeedAlternative={
                          kind === "content" &&
                          current[kind].bvid === "BV1GQgg6yEy5" &&
                          current[kind].page === 1
                            ? () => openSpeedAlternative(current[kind])
                            : undefined
                        }
                        loadingAlternative={loadingAlternative}
                        onChooseFile={kind === "course" && isEmbedded(kind) ? chooseCourseFile : undefined}
                        onRestoreEmbed={kind === "course" && courseFile.url ? restoreCourseEmbed : undefined}
                      />
                    </div>
                    {kind === "course" && courseFile.loading ? (
                      <div className="video-surface" />
                    ) : isEmbedded(kind) ? (
                      <BilibiliPlayer
                        key={current[kind].id}
                        ref={(api) => {
                          controls.current[kind] = api;
                        }}
                        item={current[kind]}
                        progress={state.progress[current[kind].id]}
                        startMuted={prefs[`${kind}StartMuted`]}
                        autoPlay={intent[kind]}
                      />
                    ) : (
                      <Player
                        key={`${current[kind].id}:${kind === "course" ? courseFile.url || "" : ""}`}
                        ref={(api) => {
                          controls.current[kind] = api;
                        }}
                        item={current[kind]}
                        progress={state.progress[current[kind].id]}
                        localSrc={kind === "course" ? courseFile.url : null}
                        volume={prefs[`${kind}Volume`]}
                        rate={prefs[`${kind}Rate`]}
                        autoPlay={intent[kind]}
                        onSurfaceTap={fullscreen ? immersive.reveal : undefined}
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
                    )}
                  </PipFrame>
                ),
            )}
            {!current.content && !current.course && (
              <div className="stage-empty">
                <h2>添加视频，开始伴练</h2>
                <button
                  className="primary-button"
                  onClick={() => showQueue(queueKind, true)}
                >
                  <Plus size={18} />
                  添加视频
                </button>
              </div>
            )}
          </div>
        </section>
      </div>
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
      {bookmark && (
        <BookmarkDialog
          key={bookmark.id}
          item={bookmark}
          progress={state.progress[bookmark.id]}
          onClose={() => setBookmark(null)}
          onSave={(position) => {
            dispatch({
              type: "progress",
              id: bookmark.id,
              position,
              completed: false,
              duration:
                stateRef.current.progress[bookmark.id]?.duration ||
                bookmark.duration,
            });
            setBookmark(null);
            notify(
              `已保存${labels[bookmark.kind]}进度 ${formatTime(position)}`,
            );
            void sync();
          }}
        />
      )}
    </main>
  );
}

function Composer({ kind, onAdd, notify }) {
  const [program, setProgram] = useState(null),
    [episode, setEpisode] = useState("");
  const [input, setInput] = useState(""),
    [loading, setLoading] = useState(false),
    [error, setError] = useState("");
  const controller = useRef(null);
  useEffect(() => () => controller.current?.abort(), []);
  const add = async (e) => {
    e.preventDefault();
    if (program && !episode) {
      setError("请先选择一期");
      return;
    }
    controller.current?.abort();
    const c = new AbortController();
    controller.current = c;
    setLoading(true);
    setError("");
    try {
      const url = program ? episode : input.trim();
      const endpoint = isBilibiliLink(url)
        ? "/api/bilibili/embed"
        : "/api/resolve";
      const r = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url }),
        signal: c.signal,
      });
      const value = await r.json();
      if (!r.ok) throw new Error(value.error || "链接识别失败");
      if (value.provider === "mango-program") {
        setProgram(value);
        setEpisode("");
        return;
      }
      onAdd(value, kind, false);
      setProgram(null);
      setEpisode("");
      setInput("");
      if (value.provider === "web")
        notify("网页链接已保存，点击条目在原站打开");
    } catch (e) {
      if (e.name !== "AbortError")
        setError(e.message || "添加失败，请稍后重试");
    } finally {
      if (!c.signal.aborted) setLoading(false);
    }
  };
  return (
    <form className="composer" onSubmit={add}>
      <label htmlFor="video-link">
        视频链接
      </label>
      <div className="link-field">
        <input
          id="video-link"
          autoFocus
          value={input}
          type="text"
          inputMode="url"
          autoComplete="off"
          spellCheck="false"
          placeholder="粘贴 B 站、芒果 TV 或其他链接"
          onChange={(e) => {
            controller.current?.abort();
            setLoading(false);
            setInput(e.target.value);
            setProgram(null);
            setEpisode("");
            setError("");
          }}
        />
        {input && (
          <IconButton
            type="button"
            label="清空链接"
            onClick={() => {
              controller.current?.abort();
              setLoading(false);
              setInput("");
              setProgram(null);
              setEpisode("");
              setError("");
            }}
          >
            <X size={16} />
          </IconButton>
        )}
      </div>
      {program && (
        <div className="program-picker">
          <label htmlFor="mango-episode">{program.title} · 选择一期</label>
          <select
            id="mango-episode"
            value={episode}
            onChange={(e) => setEpisode(e.target.value)}
          >
            <option value="">请选择一期</option>
            {program.choices.map((c) => (
              <option key={c.videoId} value={c.source} disabled={c.locked}>
                {c.date} {c.title}
                {c.locked ? " · VIP / 原站观看" : ""}
              </option>
            ))}
          </select>
          <a href={program.source} target="_blank" rel="noreferrer">
            会员期数可在芒果TV原站观看
          </a>
        </div>
      )}
      <button
        type="submit"
        className="primary-button add-link-button"
        disabled={!input.trim() || loading}
      >
        {loading ? (
          <SpinnerGap className="spin" size={18} />
        ) : (
          <Plus size={18} />
        )}{" "}
        {loading
          ? "正在添加"
          : program
            ? "加入选择的这一期"
            : `加入${labels[kind]}队列`}
      </button>
      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}
    </form>
  );
}
function useVideoPopover() {
  const [open, setOpen] = useState(false);
  const widget = useRef(null);
  const popup = useRef(null);
  const target = open ? widget.current?.closest(".stage") : null;
  useLayoutEffect(() => {
    if (!open || !target || !popup.current) return;
    const menu = popup.current;
    const position = () => {
      const bounds = target.getBoundingClientRect();
      const anchor = widget.current.getBoundingClientRect();
      menu.style.maxWidth = `${Math.max(0, bounds.width - 8)}px`;
      menu.style.maxHeight = `${Math.max(0, bounds.height - 8)}px`;
      const rect = menu.getBoundingClientRect();
      const x = Math.max(bounds.left + 4, Math.min(anchor.right - rect.width, bounds.right - rect.width - 4));
      const y = Math.max(bounds.top + 4, Math.min(anchor.bottom + 5, bounds.bottom - rect.height - 4));
      menu.style.left = `${x - bounds.left}px`;
      menu.style.top = `${y - bounds.top}px`;
    };
    position();
    menu.querySelector("button,input,select")?.focus({ preventScroll: true });
    const observer = new ResizeObserver(position);
    observer.observe(target);
    observer.observe(menu);
    return () => observer.disconnect();
  }, [open, target]);
  useEffect(() => {
    if (!open) return;
    const close = (event) => {
      if (!widget.current?.contains(event.target) && !popup.current?.contains(event.target))
        setOpen(false);
    };
    const escape = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setOpen(false);
        widget.current?.querySelector("button")?.focus();
      }
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);
  return { open, setOpen, widget, popup, target };
}

function VideoVolume({
  kind,
  embedded,
  startMuted,
  onStartMuted,
  volume,
  onVolume,
}) {
  const { open, setOpen, widget, popup, target } = useVideoPopover();
  return (
    <div className="video-volume" ref={widget}>
      <IconButton
        label={`${labels[kind]}${embedded ? "起播声音" : "音量"}`}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        {(embedded ? !startMuted : volume > 0) ? (
          <SpeakerHigh size={19} />
        ) : (
          <SpeakerSlash size={19} />
        )}
      </IconButton>
      {open && target && createPortal(
        <div
          ref={popup}
          className={`video-popover video-volume-popover ${embedded ? "embed-sound-options" : ""}`}
        >
          {embedded ? (
            <>
              <p>B 站嵌入无法实时调音量。起播静音是否生效由 B 站播放器决定。</p>
              {[false, true].map((audible) => (
                <button
                  key={String(audible)}
                  className="small-button"
                  aria-pressed={startMuted === !audible}
                  onClick={() => {
                    onStartMuted(!audible);
                    setOpen(false);
                  }}
                >
                  {audible ? "下次有声起播" : "下次静音起播"}
                </button>
              ))}
            </>
          ) : (
            <>
              <input
                type="range"
                min="0"
                max="1"
                step="0.01"
                value={volume}
                aria-label={`调整${labels[kind]}音量`}
                onChange={(event) => onVolume(Number(event.target.value))}
              />
              <output>{Math.round(volume * 100)}%</output>
              <IconButton
                label={volume ? "静音" : "恢复声音"}
                onClick={() => onVolume(volume ? 0 : 0.7)}
              >
                {volume ? (
                  <SpeakerSlash size={16} />
                ) : (
                  <SpeakerHigh size={16} />
                )}
              </IconButton>
            </>
          )}
        </div>,
        target,
      )}
    </div>
  );
}

function VideoOptions({
  kind,
  embedded,
  item,
  progress,
  playing,
  rate,
  onRate,
  onToggle,
  onSeek,
  onContinue,
  onSpeedAlternative,
  loadingAlternative,
  onChooseFile,
  onRestoreEmbed,
}) {
  const { open, setOpen, widget, popup, target } = useVideoPopover();
  const duration = progress?.duration || item.duration || 0;
  const position = progress?.completed ? 0 : progress?.position || 0;
  const closeAndRun = (action) => {
    setOpen(false);
    action();
  };
  return (
    <div className="video-options" ref={widget}>
      <button
        className="video-options-trigger"
        aria-label={`${labels[kind]}播放设置`}
        title={`${labels[kind]}播放设置`}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        {embedded ? onSpeedAlternative ? "倍速版" : <DotsThree size={21} weight="bold" /> : `${rate}×`}
      </button>
      {open && target && createPortal(
        <div ref={popup} className="video-popover video-options-popover">
          <div className="video-options-heading">
            <strong>{labels[kind]}</strong>
            <span title={item.title}>{item.title}</span>
          </div>
          {embedded ? (
            <>
              <button className="small-button" onClick={() => closeAndRun(onContinue)}>
                <Play size={15} weight="fill" /> {position ? "从书签播放" : "从头播放"}
              </button>
              {onSpeedAlternative && (
                <button className="small-button" disabled={loadingAlternative} onClick={() => closeAndRun(onSpeedAlternative)}>
                  {loadingAlternative ? "正在读取" : "使用可倍速版"}
                </button>
              )}
              {onChooseFile && (
                <button className="small-button" onClick={() => closeAndRun(onChooseFile)}>
                  使用本机训练视频
                </button>
              )}
              <p>{onSpeedAlternative ? "倍速版使用同一期公开直链。B 站嵌入的进度需要手动记录。" : "B 站嵌入的进度需要手动记录，倍速由原播放器支持情况决定。"}</p>
            </>
          ) : (
            <>
              <div className="video-transport">
                <IconButton label={`${playing ? "暂停" : "播放"}${labels[kind]}`} onClick={onToggle}>
                  {playing ? <Pause size={20} weight="fill" /> : <Play size={20} weight="fill" />}
                </IconButton>
                <span className="track-time">{formatTime(position)} / {formatTime(duration)}</span>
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
              />
              <label className="video-rate">
                播放倍速
                <select
                  className="rate-select"
                  aria-label={`${labels[kind]}播放倍速`}
                  value={rate}
                  onChange={(e) => onRate(Number(e.target.value))}
                >
                  {[0.5, 0.75, 1, 1.25, 1.5, 2, 3].map((n) => (
                    <option key={n} value={n}>{n}×</option>
                  ))}
                </select>
              </label>
              {onRestoreEmbed && (
                <button className="small-button" onClick={() => closeAndRun(onRestoreEmbed)}>恢复 B 站</button>
              )}
            </>
          )}
        </div>,
        target,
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
          设备同步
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
