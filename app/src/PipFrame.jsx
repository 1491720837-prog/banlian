import { useEffect, useRef, useState } from "react";
import { ArrowsOut } from "@phosphor-icons/react";
import { constrainPip } from "./pip-geometry.js";
export function PipFrame({
  active,
  kind,
  stageRef,
  prefs,
  onChange,
  immersive = false,
  children,
}) {
  const frame = useRef(null),
    pointers = useRef(new Map()),
    gesture = useRef(null),
    suppress = useRef(0);
  const [size, setSize] = useState({ width: 1000, height: 562.5 });
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) =>
      setSize({
        width: entry.contentRect.width,
        height: entry.contentRect.height,
      }),
    );
    if (stageRef.current) observer.observe(stageRef.current);
    return () => observer.disconnect();
  }, [stageRef]);
  const headerHeight = immersive ? 0 : 32;
  const rect = constrainPip(
    size,
    {
      width: size.width * prefs.pipSize,
      left: 0,
      top: 0,
    },
    headerHeight,
  );
  rect.left = prefs.x * Math.max(0, size.width - rect.width);
  rect.top = prefs.y * Math.max(0, size.height - rect.height);
  const measure = () => {
    const s = stageRef.current.getBoundingClientRect(),
      r = frame.current.getBoundingClientRect();
    return {
      stage: s,
      rect: {
        width: r.width,
        height: r.height,
        left: r.left - s.left,
        top: r.top - s.top,
      },
    };
  };
  const baseline = (mode) => {
    const p = [...pointers.current.values()],
      m = measure();
    gesture.current = {
      ...m,
      mode,
      points: p,
      distance: p.length > 1 ? Math.hypot(p[1].x - p[0].x, p[1].y - p[0].y) : 0,
    };
  };
  const publish = (r) => {
    const s = stageRef.current.getBoundingClientRect(),
      c = constrainPip(s, r, headerHeight);
    onChange({
      pipSize: c.width / s.width,
      x: c.left / Math.max(1, s.width - c.width),
      y: c.top / Math.max(1, s.height - c.height),
    });
  };
  const start = (e) => {
    if (!active || e.button !== 0) return;
    const resize = e.target.closest("[data-pip-resize]"),
      move =
        e.target.closest("[data-pip-move]") ||
        (e.target.closest(".pip-toolbar") &&
          !e.target.closest("button,input,select,a,.video-volume-popover")) ||
        (immersive &&
          !e.target.closest("button,input,select,a,.video-volume-popover"));
    if (
      !resize &&
      !move &&
      (e.pointerType !== "touch" ||
        e.target.closest("button,input,select,a,.video-volume-popover"))
    )
      return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    frame.current.setPointerCapture(e.pointerId);
    baseline(resize ? "resize" : "move");
  };
  const moving = (e) => {
    if (!pointers.current.has(e.pointerId) || !gesture.current) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const p = [...pointers.current.values()],
      g = gesture.current;
    if (p.length > 1 && g.points.length > 1 && g.distance > 0) {
      const a = {
          x: (g.points[0].x + g.points[1].x) / 2 - g.stage.left,
          y: (g.points[0].y + g.points[1].y) / 2 - g.stage.top,
        },
        b = {
          x: (p[0].x + p[1].x) / 2 - g.stage.left,
          y: (p[0].y + p[1].y) / 2 - g.stage.top,
        };
      const width = constrainPip(
          g.stage,
          {
            ...g.rect,
            width:
              (g.rect.width * Math.hypot(p[1].x - p[0].x, p[1].y - p[0].y)) /
              g.distance,
          },
          headerHeight,
        ).width,
        height = (width * 9) / 16 + headerHeight;
      publish({
        width,
        left: b.x - ((a.x - g.rect.left) / g.rect.width) * width,
        top: b.y - ((a.y - g.rect.top) / g.rect.height) * height,
      });
    } else {
      const dx = p[0].x - g.points[0].x,
        dy = p[0].y - g.points[0].y;
      if (Math.abs(dx) + Math.abs(dy) < 4) return;
      publish(
        g.mode === "resize"
          ? {
              ...g.rect,
              width:
                g.rect.width +
                (Math.abs(dx) >= Math.abs(dy) ? dx : (dy * 16) / 9),
            }
          : { ...g.rect, left: g.rect.left + dx, top: g.rect.top + dy },
      );
    }
    suppress.current = Date.now() + 350;
    e.preventDefault();
  };
  const end = (e) => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size) baseline("move");
    else gesture.current = null;
  };
  return (
    <div
      ref={frame}
      data-kind={kind}
      className={`video-tile ${active ? "pip-video" : "main-video"}`}
      style={
        active
          ? {
              width: rect.width,
              height: rect.height,
              left: rect.left,
              top: rect.top,
            }
          : undefined
      }
      onPointerDownCapture={start}
      onPointerMove={moving}
      onPointerUp={end}
      onPointerCancel={end}
      onClickCapture={(e) => {
        if (
          active &&
          Date.now() < suppress.current &&
          (!e.target.closest("button,input,select,a") ||
            e.target.closest("[data-pip-move],[data-pip-resize]"))
        ) {
          e.preventDefault();
          e.stopPropagation();
        }
      }}
    >
      {children}
      {active && (
        <button
          className="pip-resize-corner"
          data-pip-resize
          aria-label="拖动边角缩放小窗"
          title="拖动缩放，或用双指缩放"
          onKeyDown={(e) => {
            if (["ArrowLeft", "ArrowRight"].includes(e.key)) {
              e.preventDefault();
              publish({
                ...rect,
                width: rect.width + (e.key === "ArrowRight" ? 20 : -20),
              });
            }
          }}
        >
          <ArrowsOut size={16} />
        </button>
      )}
    </div>
  );
}
