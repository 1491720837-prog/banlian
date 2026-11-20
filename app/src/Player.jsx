import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import {
  ArrowClockwise,
  ArrowSquareOut,
  Play,
  SpinnerGap,
} from "@phosphor-icons/react";
let audioContext;
const nodes = new WeakMap();
function audio(video, volume) {
  // Android and desktop browsers support independent native media volume.
  // iPadOS ignores that setting, so only those devices need a Web Audio mixer.
  const ios =
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  if (!ios) {
    video.volume = volume;
    return;
  }
  const Context = window.AudioContext || window.webkitAudioContext;
  if (!Context) {
    video.volume = volume;
    return;
  }
  audioContext ||= new Context();
  if (!nodes.has(video)) {
    const source = audioContext.createMediaElementSource(video),
      gain = audioContext.createGain();
    source.connect(gain);
    gain.connect(audioContext.destination);
    nodes.set(video, gain);
  }
  nodes.get(video).gain.value = volume;
  audioContext.resume().catch(() => {});
}
export const Player = forwardRef(function Player(
  {
    item,
    localSrc,
    progress,
    volume,
    rate = 1,
    autoPlay,
    onProgress,
    onEnded,
    onPlaying,
    onSurfaceTap,
  },
  ref,
) {
  const video = useRef(null),
    wanted = useRef(!!autoPlay),
    initial = useRef(progress?.completed ? 0 : progress?.position || 0),
    last = useRef(-1),
    volumeRef = useRef(volume);
  const [src, setSrc] = useState(""),
    [streamType, setStreamType] = useState("file"),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [playing, setPlaying] = useState(false),
    [attempt, setAttempt] = useState(0);
  const report = (complete = false) => {
    const el = video.current;
    if (el && Number.isFinite(el.currentTime) && el.readyState > 0)
      onProgress(
        el.currentTime,
        Number.isFinite(el.duration) ? el.duration : item.duration,
        complete || el.ended,
      );
  };
  const play = () => {
    wanted.current = true;
    const el = video.current;
    if (!el || !el.getAttribute("src")) return;
    audio(el, volumeRef.current);
    el.play().catch((e) => {
      if (e.name !== "AbortError") {
        wanted.current = false;
        setError(
          e.name === "NotAllowedError"
            ? "浏览器需要你点击这个画面开始播放"
            : "播放未能开始，请重试",
        );
      }
    });
  };
  useImperativeHandle(ref, () => ({
    play,
    pause: () => {
      wanted.current = false;
      video.current?.pause();
      report();
    },
    toggle: () =>
      video.current?.paused
        ? play()
        : ((wanted.current = false), video.current.pause()),
    seek: (seconds) => {
      const el = video.current;
      if (el?.readyState > 0) {
        el.currentTime = Math.min(seconds, el.duration || item.duration);
        report();
      }
    },
    save: report,
  }));
  useEffect(() => {
    const c = new AbortController();
    let disposed = false;
    setBusy(true);
    if (localSrc) {
      setStreamType("file");
      setSrc(localSrc);
      setError("");
      return () => c.abort();
    }
    fetch(
      item.provider === "direct"
        ? "/api/direct/playback"
        : item.provider === "mango"
          ? `/api/mango/playback/${item.videoId}?refresh=${attempt ? 1 : 0}`
          : `/api/playback/${item.bvid}?p=${item.page}`,
      item.provider === "direct"
        ? {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ url: item.source }),
            signal: c.signal,
          }
        : { signal: c.signal },
    )
      .then(async (r) => {
        const j = await r.json();
        if (!r.ok) throw new Error(j.error);
        return j;
      })
      .then((j) => {
        if (!disposed) {
          setStreamType(j.type || "file");
          setSrc(j.url);
          setError("");
        }
      })
      .catch((e) => {
        if (!disposed) {
          setBusy(false);
          setError(e.message || "视频无法加载");
        }
      });
    return () => {
      disposed = true;
      c.abort();
      const el = video.current;
      el?.pause();
    };
  }, [
    item.bvid,
    item.page,
    item.videoId,
    item.source,
    item.provider,
    localSrc,
    attempt,
  ]);
  useEffect(() => {
    if (!src || streamType !== "hls") return;
    const el = video.current;
    let hls,
      disposed = false;
    if (el.canPlayType("application/vnd.apple.mpegurl")) el.src = src;
    else
      import("hls.js")
        .then(({ default: Hls }) => {
          if (disposed) return;
          if (!Hls.isSupported()) {
            setBusy(false);
            setError("当前浏览器暂不支持这类视频，请使用原站播放");
            return;
          }
          hls = new Hls({
            maxBufferLength: 30,
            startPosition: initial.current || -1,
          });
          hls.on(Hls.Events.ERROR, (_event, data) => {
            if (data.fatal) {
              setBusy(false);
              setError("芒果视频连接中断，请重试获取新的播放地址");
            }
          });
          hls.on(Hls.Events.MEDIA_ATTACHED, () => hls.loadSource(src));
          hls.attachMedia(el);
        })
        .catch(() => {
          if (!disposed) {
            setBusy(false);
            setError("播放器加载失败，请重试");
          }
        });
    return () => {
      disposed = true;
      hls?.destroy();
      el.pause();
      el.removeAttribute("src");
      el.load();
    };
  }, [src, streamType]);
  useEffect(() => {
    if (video.current) {
      video.current.playbackRate = rate;
      video.current.defaultPlaybackRate = rate;
      video.current.preservesPitch = true;
    }
  }, [rate, src]);
  useEffect(() => {
    volumeRef.current = volume;
    const el = video.current;
    if (el && nodes.has(el)) nodes.get(el).gain.value = volume;
    else if (el) el.volume = volume;
  }, [volume]);
  useEffect(() => {
    // A newly paired device may already have mounted this same video at zero.
    // Adopt the received bookmark while paused; never seek an actively playing device remotely.
    const el = video.current,
      position = progress?.completed ? 0 : progress?.position || 0;
    if (!el || el.readyState === 0) {
      initial.current = position;
      return;
    }
    if (el.paused && !el.seeking && Math.abs(el.currentTime - position) > 2)
      el.currentTime = Math.min(position, Math.max(0, el.duration - 0.5));
  }, [progress?.updatedAt, progress?.position]);
  return (
    <div className={`video-surface ${playing ? "is-playing" : ""}`}>
      <video
        ref={video}
        src={streamType === "hls" ? undefined : src || undefined}
        poster={item.cover}
        playsInline
        preload="metadata"
        aria-label={item.title}
        onLoadedMetadata={() => {
          const el = video.current;
          el.playbackRate = rate;
          el.defaultPlaybackRate = rate;
          if (initial.current > 0)
            el.currentTime = Math.min(
              initial.current,
              Math.max(0, el.duration - 0.5),
            );
          initial.current = 0;
          setBusy(false);
          if (!item.duration && Number.isFinite(el.duration))
            onProgress(el.currentTime, el.duration, false);
        }}
        onCanPlay={() => {
          setBusy(false);
          if (wanted.current && video.current?.paused) play();
        }}
        onWaiting={() => {
          if (wanted.current) setBusy(true);
        }}
        onPlaying={() => {
          setBusy(false);
          setError("");
          setPlaying(true);
          onPlaying(true);
        }}
        onPause={() => {
          setPlaying(false);
          onPlaying(false);
          report();
        }}
        onTimeUpdate={() => {
          const t = video.current?.currentTime || 0;
          if (Math.abs(t - last.current) >= 0.75) {
            last.current = t;
            report();
          }
        }}
        onEnded={() => {
          wanted.current = false;
          setPlaying(false);
          report(true);
          onEnded(video.current.duration);
        }}
        onError={() => {
          if (src) {
            setBusy(false);
            setError("视频源暂时无法播放，请重试或打开原链接");
          }
        }}
        onClick={() => {
          if (onSurfaceTap) return onSurfaceTap();
          if (video.current?.paused) play();
          else {
            wanted.current = false;
            video.current.pause();
          }
        }}
      />
      {!playing && !busy && !error && (
        <button
          className="video-play"
          aria-label={`播放${item.kind === "course" ? "课程" : "内容"}`}
          onClick={play}
        >
          <Play size={26} weight="fill" />
        </button>
      )}
      {busy && (
        <div className="media-loading">
          <SpinnerGap className="spin" size={26} />
          <span>正在连接视频</span>
        </div>
      )}
      {error && (
        <div className="media-error" role="alert">
          <span>{error}</span>
          <div>
            <button
              className="small-button"
              onClick={() => {
                initial.current =
                  video.current?.currentTime || progress?.position || 0;
                setError("");
                setSrc("");
                setAttempt((x) => x + 1);
              }}
            >
              <ArrowClockwise size={16} />
              重试
            </button>
            <a
              className="small-button"
              href={item.source}
              target="_blank"
              rel="noreferrer"
            >
              <ArrowSquareOut size={16} />
              原站播放
            </a>
          </div>
        </div>
      )}
    </div>
  );
});
