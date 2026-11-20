import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import { BookmarkSimple, Play, X } from "@phosphor-icons/react";
import { formatTime } from "./session.js";

export const isBilibili = (item) => Boolean(item?.bvid);

export function isBilibiliLink(input) {
  return (
    /^BV[\da-zA-Z]{10}(?:\?[^\s]*)?$/.test(input) ||
    /https?:\/\/(?:(?:www\.|m\.)?bilibili\.com\/video\/BV|b23\.tv\/)/i.test(
      input,
    )
  );
}

export const BilibiliPlayer = forwardRef(function BilibiliPlayer(
  { item, progress, autoPlay, startMuted },
  ref,
) {
  const position = progress?.completed ? 0 : progress?.position || 0;
  const [opened, setOpened] = useState(() =>
    autoPlay ? { position, attempt: 0, muted: startMuted } : null,
  );
  const start = () =>
    setOpened((prev) => ({
      position,
      attempt: (prev?.attempt ?? 0) + 1,
      muted: startMuted,
    }));
  const isiPad =
    /iPad/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

  useImperativeHandle(ref, () => ({
    play: () => start(),
    save() {},
    pause() {},
  }));

  const params = new URLSearchParams({
    bvid: item.bvid,
    p: String(item.page),
    t: String(Math.floor(opened?.position || 0)),
    // The mobile embed parses only "true" as true. Preserve tap-to-start
    // for mobile audible playback, where autoplay can be blocked.
    autoplay: opened?.muted ? "true" : "1",
    muted: opened?.muted ? "true" : "false",
    danmaku: "0",
  });
  return (
    <div className="video-surface bili-surface">
      {opened ? (
        <iframe
          key={opened.attempt}
          title={`B 站播放器：${item.title}`}
          src={`https://player.bilibili.com/player.html?${params}`}
          allow={
            isiPad ? "autoplay; fullscreen 'none'" : "autoplay; fullscreen"
          }
          referrerPolicy="strict-origin-when-cross-origin"
        />
      ) : (
        <>
          {item.cover && (
            <img className="bili-poster" src={item.cover} alt="" />
          )}
          <button className="video-play bili-start" onClick={() => start()}>
            <Play size={20} weight="fill" />
            {position ? `继续 ${formatTime(position)}` : "播放"}
          </button>
        </>
      )}
    </div>
  );
});

export function BookmarkDialog({ item, progress, onSave, onClose }) {
  const dialog = useRef(null);
  const [value, setValue] = useState(() =>
    progress?.position ? formatTime(progress.position) : "",
  );
  const [error, setError] = useState("");
  useEffect(() => {
    dialog.current.showModal();
  }, []);

  const save = (e) => {
    e.preventDefault();
    const raw = value.trim().replace(/：/g, ":");
    const parts = raw.split(":");
    const seconds = parts.reduce((total, part) => total * 60 + Number(part), 0);
    if (
      !/^\d{1,8}(?::[0-5]?\d){0,2}$/.test(raw) ||
      !Number.isSafeInteger(seconds) ||
      seconds > 359999 ||
      (item.duration > 0 && seconds > item.duration)
    ) {
      setError("请输入视频内的时间，例如 15:23 或 1:05:23");
      return;
    }
    onSave(seconds);
  };
  return (
    <dialog
      ref={dialog}
      className="sync-dialog bookmark-dialog"
      onCancel={onClose}
    >
      <form onSubmit={save}>
        <div className="dialog-heading">
          <h2>
            <BookmarkSimple size={24} /> 记进度
          </h2>
          <button
            className="icon-button"
            type="button"
            aria-label="关闭记进度"
            onClick={onClose}
          >
            <X size={20} />
          </button>
        </div>
        <p>填入 B 站播放器显示的时间。下次点「继续」会从这里开始。</p>
        <label htmlFor="bookmark-time">播放时间</label>
        <input
          id="bookmark-time"
          autoFocus
          autoComplete="off"
          placeholder="例如 15:23"
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            setError("");
          }}
        />
        {error && (
          <p className="field-error" role="alert">
            {error}
          </p>
        )}
        <button className="primary-button" type="submit">
          保存进度
        </button>
      </form>
    </dialog>
  );
}
