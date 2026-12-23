import { useCallback, useEffect, useRef, useState } from "react";

export function useImmersive(panel, visible) {
  const [fullscreen, setFullscreen] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(false);
  const timer = useRef(),
    native = useRef(false),
    automatic = useRef(false),
    declined = useRef(false);
  const interacting = useRef(false);
  const hide = useCallback(() => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      if (
        !interacting.current &&
        !panel.current?.querySelector(".queue-panel:not([hidden]),.video-popover,dialog[open]")
      ) {
        setControlsVisible(false);
        const focused = document.activeElement;
        if (panel.current?.contains(focused) && focused !== panel.current)
          focused.blur();
      }
    }, 3500);
  }, [panel]);
  const reveal = useCallback(() => {
    setControlsVisible(true);
    hide();
  }, [hide]);
  const exit = useCallback(async () => {
    declined.current = true;
    automatic.current = false;
    setFullscreen(false);
    setControlsVisible(false);
    clearTimeout(timer.current);
    try {
      screen.orientation?.unlock?.();
    } catch {}
    if (document.fullscreenElement || document.webkitFullscreenElement) {
      try {
        await (document.exitFullscreen?.() ||
          document.webkitExitFullscreen?.());
      } catch {}
    }
    native.current = false;
  }, []);
  const toggle = useCallback(async () => {
    if (fullscreen) return exit();
    declined.current = false;
    automatic.current = false;
    setControlsVisible(false);
    setFullscreen(true);
    const el = panel.current;
    try {
      const request = el?.requestFullscreen || el?.webkitRequestFullscreen;
      if (request) {
        await request.call(el);
        native.current = true;
      }
    } catch {
      /* CSS immersion remains available on browsers without element fullscreen. */
    }
    try {
      await screen.orientation?.lock?.("landscape");
    } catch {}
  }, [exit, fullscreen, panel]);
  useEffect(() => {
    const changed = () => {
      if (
        !(document.fullscreenElement || document.webkitFullscreenElement) &&
        native.current
      ) {
        native.current = false;
        exit();
      }
    };
    document.addEventListener("fullscreenchange", changed);
    document.addEventListener("webkitfullscreenchange", changed);
    return () => {
      document.removeEventListener("fullscreenchange", changed);
      document.removeEventListener("webkitfullscreenchange", changed);
    };
  }, [exit]);
  useEffect(() => {
    // A rotated phone enters immersion directly. Tablets use the fullscreen action.
    const landscape = matchMedia(
      "(orientation: landscape) and (max-height: 600px) and (pointer: coarse)",
    );
    const changed = () => {
      if (!landscape.matches || !visible) declined.current = false;
      if (visible && landscape.matches && !fullscreen && !declined.current) {
        automatic.current = true;
        setFullscreen(true);
        setControlsVisible(false);
      } else if (automatic.current && (!visible || !landscape.matches)) exit();
    };
    changed();
    landscape.addEventListener("change", changed);
    return () => landscape.removeEventListener("change", changed);
  }, [visible, fullscreen, exit]);
  useEffect(() => {
    if (!fullscreen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const key = (e) => {
      if (e.key === "Escape" && !e.defaultPrevented && !panel.current?.querySelector(".queue-panel:not([hidden]),.video-popover,dialog[open]")) exit();
      else if (e.key === "Tab") reveal();
    };
    window.addEventListener("keydown", key);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", key);
      clearTimeout(timer.current);
    };
  }, [fullscreen, exit, reveal, panel]);
  useEffect(() => () => clearTimeout(timer.current), []);
  return {
    fullscreen,
    controlsVisible,
    toggle,
    exit,
    reveal,
    interact: () => {
      interacting.current = true;
      clearTimeout(timer.current);
    },
    release: () => {
      interacting.current = false;
      hide();
    },
  };
}
