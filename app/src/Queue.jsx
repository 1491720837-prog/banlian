import { useState } from "react";
import {
  DndContext,
  PointerSensor,
  KeyboardSensor,
  closestCenter,
  useSensor,
  useSensors,
  DragOverlay,
} from "@dnd-kit/core";
import {
  SortableContext,
  useSortable,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  arrayMove,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  DotsSixVertical,
  Trash,
  ArrowSquareOut,
  VideoCamera,
  Play,
} from "@phosphor-icons/react";
import { formatTime } from "./session.js";
const labels = { content: "内容", course: "课程" };
export function Queue({ kind, state, onSelect, onRemove, onReorder }) {
  const ids = state.queues[kind].ids,
    [drag, setDrag] = useState(null);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );
  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragStart={(e) => setDrag(e.active.id)}
      onDragCancel={() => setDrag(null)}
      onDragEnd={({ active, over }) => {
        setDrag(null);
        if (over && active.id !== over.id)
          onReorder(
            kind,
            arrayMove(ids, ids.indexOf(active.id), ids.indexOf(over.id)),
          );
      }}
      accessibility={{
        screenReaderInstructions: {
          draggable: "按空格拿起视频，按上下箭头调整顺序，再按空格放下。",
        },
      }}
    >
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
        <div className="queue-list" aria-label={`${labels[kind]}队列列表`}>
          {ids.length ? (
            ids.map((id) => (
              <QueueItem
                key={id}
                item={state.items[id]}
                progress={state.progress[id]}
                current={state.active[kind].id === id}
                onSelect={() => onSelect(kind, id)}
                onRemove={() => onRemove(kind, id)}
              />
            ))
          ) : (
            <p className="queue-empty">暂无{labels[kind]}</p>
          )}
        </div>
      </SortableContext>
      <DragOverlay>
        {drag && (
          <div className="queue-drag-preview">{state.items[drag].title}</div>
        )}
      </DragOverlay>
    </DndContext>
  );
}
function QueueItem({ item, progress, current, onSelect, onRemove }) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: item.id });
  const external = item.provider === "web";
  return (
    <div
      ref={setNodeRef}
      data-item-id={item.id}
      className={`queue-item ${current ? "current" : ""} ${isDragging ? "is-dragging" : ""}`}
      style={{ transform: CSS.Transform.toString(transform), transition }}
    >
      <button
        ref={setActivatorNodeRef}
        className="queue-drag-handle"
        {...attributes}
        {...listeners}
        aria-label={`拖动排序：${item.title}`}
      >
        <DotsSixVertical size={22} />
      </button>
      <button
        className="queue-item-main"
        onClick={onSelect}
        aria-current={current ? "true" : undefined}
        aria-label={`${external ? "原站打开" : progress?.position && !progress.completed ? "继续播放" : "播放"}：${item.title}`}
      >
        {item.cover ? (
          <img src={item.cover} alt="" draggable="false" />
        ) : (
          <span className="source-cover">
            <VideoCamera size={25} />
          </span>
        )}
        <span>
          <strong>{item.title}</strong>
          {external ? (
            <small className="external-badge">
              原站打开 · 暂不支持双播 <ArrowSquareOut size={12} />
            </small>
          ) : progress?.completed ? (
            <small className="resume-chip">已播完 · 重新播放</small>
          ) : progress?.position > 0 ? (
            <small className="resume-chip">
              <Play size={11} weight="fill" />
              继续上次{labels[item.kind]} {formatTime(progress.position)}
            </small>
          ) : null}
        </span>
      </button>
      <button
        className="queue-remove"
        aria-label={`移除：${item.title}`}
        onClick={onRemove}
      >
        <Trash size={16} />
      </button>
    </div>
  );
}
