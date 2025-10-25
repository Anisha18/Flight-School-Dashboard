// src/components/lessonSlidesManager.jsx
import React, { useRef, useState, memo } from "react";
import PropTypes from "prop-types";
import "../css/lessonSlidesManager.css";

const API_BASE = process.env.REACT_APP_API_BASE;

export default function LessonSlidesManager({
  kind,
  slides = [],
  lessonId,
  onTitleChange = () => {},
  onVisibilityChange = () => {},
  onDelete = () => {},
  onReorder = () => {},
  // Progress UI while PPT/PPTX converts:
  conversionStatus = { state: "idle", progress: null, message: "" },
  onRetryConversionCheck = null, // optional & safe-guarded below
}) {
  const listRef = useRef(null);
  const dragFromRef = useRef(null); // index number
  const dragOverRef = useRef(null); // index number

  const isSlidesKind = !kind || kind === "ppt" || kind === "pptx";
  if (!isSlidesKind) return null;

  // ---- Helpers for DnD payload (broad browser support) ----
  const setDragPayload = (dt, index) => {
    const v = String(index);
    try {
      dt.setData("application/x-lsm-index", v);
    } catch {}
    try {
      dt.setData("text/plain", v);
    } catch {}
    try {
      dt.setData("text", v);
    } catch {}
    try {
      dt.dropEffect = "move";
    } catch {}
    try {
      dt.effectAllowed = "move";
    } catch {}
  };

  const getDragPayload = (dt) => {
    const types = ["application/x-lsm-index", "text/plain", "text"];
    for (const t of types) {
      try {
        const val = dt.getData(t);
        if (val && /^\d+$/.test(val)) return parseInt(val, 10);
      } catch {}
    }
    return NaN;
  };

  // Find the row index under the cursor using elementsFromPoint;
  // snap to the row you're over, anywhere inside it.
  const getRowIndexFromPoint = (clientX, clientY) => {
    const root = listRef.current;
    if (!root) return null;

    const els =
      (document.elementsFromPoint &&
        document.elementsFromPoint(clientX, clientY)) || [
        document.elementFromPoint(clientX, clientY),
      ] ||
      [];

    for (const el of els) {
      if (!el) continue;
      const rowEl = el.closest?.(".lsm-row");
      if (rowEl && root.contains(rowEl)) {
        const idxAttr = rowEl.getAttribute("data-index");
        if (idxAttr && /^\d+$/.test(idxAttr)) return parseInt(idxAttr, 10);
      }
    }
    // If nothing matched, snap to end if we have slides
    return slides.length ? slides.length - 1 : 0;
  };

  // --- Container-level DnD (single source of truth) ---
  const handleListDragOver = (e) => {
    e.preventDefault(); // required to allow drop
    try {
      e.dataTransfer.dropEffect = "move";
    } catch {}
    const idx = getRowIndexFromPoint(e.clientX, e.clientY);
    dragOverRef.current = idx;
  };

  const handleListDrop = (e) => {
    e.preventDefault();
    const from = Number.isInteger(dragFromRef.current)
      ? dragFromRef.current
      : getDragPayload(e.dataTransfer);
    const to = Number.isInteger(dragOverRef.current)
      ? dragOverRef.current
      : getRowIndexFromPoint(e.clientX, e.clientY);

    dragFromRef.current = null;
    dragOverRef.current = null;

    if (!Number.isInteger(from) || !Number.isInteger(to)) return;
    if (from === to) return;
    onReorder(from, to);
  };

  return (
    <div className="lsm">
      <div
        className="lsm-list"
        ref={listRef}
        onDragOver={handleListDragOver}
        onDrop={handleListDrop}
      >
        {/* Progress / empty panel (PPT/PPTX only) */}
        {slides.length === 0 && (kind === "ppt" || kind === "pptx") && (
          <ProgressPanel
            conversionStatus={conversionStatus}
            onRetryConversionCheck={() => {
              if (typeof onRetryConversionCheck === "function") {
                onRetryConversionCheck(); // call with NO event arg
              }
            }}
          />
        )}

        {/* Slides */}
        {slides.map((s, listIndex) => {
          const rowId = s.id ?? listIndex;
          return (
            <SlideRow
              key={rowId}
              index={listIndex}
              rowId={rowId}
              lessonId={lessonId}
              slide={s}
              onTitleChange={onTitleChange}
              onVisibilityChange={onVisibilityChange}
              onDelete={onDelete}
              onReorder={onReorder}
              // Row-level DnD handle only starts/ends drag;
              // the list container decides the destination.
              onDragStart={(e) => {
                dragFromRef.current = listIndex;
                setDragPayload(e.dataTransfer, listIndex);
                const row = e.currentTarget.closest(".lsm-row");
                if (row) row.classList.add("dragging");
              }}
              onDragEnd={(e) => {
                const row = e.currentTarget.closest(".lsm-row");
                if (row) row.classList.remove("dragging");
                dragFromRef.current = null;
              }}
              total={slides.length}
            />
          );
        })}

        {/* If not converting and still no slides (non-PPT/edge case) */}
        {slides.length === 0 && kind !== "ppt" && kind !== "pptx" && (
          <div className="lsm-empty">
            <div className="lsm-empty-icon">
              <span className="material-symbols-outlined">slideshow</span>
            </div>
            <div className="lsm-empty-panel">
              <div className="lsm-empty-text">No slides to display yet.</div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function ProgressPanel({ conversionStatus, onRetryConversionCheck }) {
  const state = conversionStatus?.state || "idle"; // 'queued'|'processing'|'done'|'error'|'idle'
  const pct =
    typeof conversionStatus?.progress === "number"
      ? Math.max(0, Math.min(100, conversionStatus.progress))
      : null;

  const isError = state === "error";
  const message =
    conversionStatus?.message ||
    (isError
      ? "The converter hit a snag. You can retry."
      : state === "queued"
      ? "Queued for conversion…"
      : "Converting slides…");

  return (
    <div
      className="lsm-empty lsm-progress-surface"
      // Ensure the panel, not the list behind it, receives the pointer events.
      style={{ pointerEvents: "auto", position: "relative", zIndex: 2 }}
      onClick={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
      onDragOver={(e) => e.preventDefault()} // don’t let the list-level DnD eat events
      onDrop={(e) => e.preventDefault()}
    >
      <div className="lsm-empty-icon">
        <span className="material-symbols-outlined">
          {isError ? "error" : "hourglass_top"}
        </span>
      </div>
      <div
        className="lsm-empty-panel"
        style={{ pointerEvents: "auto" }} // explicit
        onClick={(e) => e.stopPropagation()}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="lsm-empty-col">
          <div className="lsm-empty-title">
            {isError ? "Conversion failed" : "Converting slides…"}
          </div>

          {typeof pct === "number" ? (
            <div className="lsm-progress" aria-label="Conversion progress">
              <div className="lsm-progress-bar" style={{ width: `${pct}%` }} />
            </div>
          ) : (
            <div
              className="lsm-progress lsm-progress--indeterminate"
              aria-label="Conversion in progress"
              // Make the animated bar ignore clicks
              style={{ pointerEvents: "none" }}
            >
              <div className="lsm-progress-bar" />
            </div>
          )}

          <div className="lsm-empty-sub">{message}</div>

          <div className="lsm-empty-actions">
            <button
              type="button"
              className="btn"
              // Don’t pass the event up — just call the handler
              onClick={() =>
                typeof onRetryConversionCheck === "function" &&
                onRetryConversionCheck()
              }
              onMouseDown={(e) => e.stopPropagation()}
            >
              Retry now
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

ProgressPanel.propTypes = {
  conversionStatus: PropTypes.shape({
    state: PropTypes.string,
    progress: PropTypes.number,
    message: PropTypes.string,
  }),
  onRetryConversionCheck: PropTypes.func, // optional
};

const SlideRow = memo(function SlideRow({
  index,
  rowId,
  lessonId,
  slide,
  onTitleChange,
  onVisibilityChange,
  onDelete,
  onReorder,
  onDragStart,
  onDragEnd,
  total,
}) {
  const [imgError, setImgError] = useState(false);
  const [retryTick, setRetryTick] = useState(0);

  const visible = slide.visible !== false;
  const placeholder = `Page ${index + 1}`;

  // Use source index if present so previews work BEFORE save re-order persist
  const effectiveIndex = Number.isFinite(slide.srcIdx) ? slide.srcIdx : index;
  const bust = slide._rev ?? slide.etag ?? slide.updatedAt ?? 0;

  const previewUrl = slide.objectKey
    ? `${API_BASE}/api/media/object/${encodeURIComponent(
        slide.objectKey
      )}/stream`
    : lessonId != null
    ? `${API_BASE}/api/media/lesson/${lessonId}/slide/${effectiveIndex}`
    : null;

  let computedImgUrl = previewUrl;
  if (computedImgUrl) {
    const sep = computedImgUrl.includes("?") ? "&" : "?";
    computedImgUrl += `${sep}b=${encodeURIComponent(bust)}`;
    if (retryTick > 0) computedImgUrl += `&r=${retryTick}`;
  }

  const moveUp = () => onReorder(index, Math.max(0, index - 1));
  const moveDown = () => onReorder(index, Math.min(total - 1, index + 1));
  const moveTo = (pos) => {
    const to = Math.min(Math.max(0, pos), total - 1);
    if (to !== index) onReorder(index, to);
  };

  return (
    <div
      className={`lsm-row ${visible ? "" : "is-hidden"}`}
      data-index={index}
      // Drag-over/drop managed by the list container to avoid bubbling issues
    >
      <button
        type="button"
        className="lsm-del"
        title="Delete slide"
        aria-label={`Delete ${placeholder}`}
        onClick={() => onDelete(rowId)}
        onKeyDown={(e) => {
          if (e.key === "Delete" || e.key === "Backspace") {
            e.preventDefault();
            onDelete(rowId);
          }
        }}
      >
        <span className="material-symbols-outlined">remove</span>
      </button>

      <div
        className="lsm-drag"
        role="button"
        tabIndex={0}
        aria-label="Reorder slide"
        draggable
        onDragStart={onDragStart}
        onDragEnd={onDragEnd}
        onKeyDown={(e) => {
          if (e.altKey && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
            e.preventDefault();
            e.key === "ArrowUp" ? moveUp() : moveDown();
          }
        }}
        title="Drag to reorder (Alt+↑/↓ to move)"
      >
        <span className="material-symbols-outlined">drag_indicator</span>
      </div>

      <div className="lsm-panel">
        <div className="lsm-controls">
          <div className="lsm-title-wrap">
            <label className="lsm-title-label">{placeholder} Title:</label>
            <input
              type="text"
              className="lsm-title-input"
              value={slide.title ?? ""}
              onChange={(e) => onTitleChange(rowId, e.target.value)}
              placeholder={`${placeholder} title…`}
            />
          </div>

          <div className="lsm-vis-wrap">
            <label className="lsm-vis-label">
              <input
                type="checkbox"
                className="lsm-vis-checkbox"
                checked={visible}
                onChange={(e) => onVisibilityChange(rowId, e.target.checked)}
              />
              <span className="lsm-vis-text">Show this slide</span>
            </label>
          </div>

          <div className="lsm-reorder-compact">
            <button
              className="lsm-ord-btn"
              onClick={moveUp}
              disabled={index === 0}
              title="Move up"
            >
              <span className="material-symbols-outlined">arrow_upward</span>
            </button>
            <button
              className="lsm-ord-btn"
              onClick={moveDown}
              disabled={index === total - 1}
              title="Move down"
            >
              <span className="material-symbols-outlined">arrow_downward</span>
            </button>
            <label className="lsm-move-to">
              <span>Pos</span>
              <select
                aria-label="Move to position"
                value={index}
                onChange={(e) => moveTo(parseInt(e.target.value, 10))}
              >
                {Array.from({ length: total }, (_, i) => (
                  <option key={i} value={i}>
                    {i + 1}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>

        <div
          className="lsm-preview"
          // Prevent images themselves from starting their own drag ghost
          onDragStart={(e) => {
            if (e.target.tagName === "IMG") e.preventDefault();
          }}
        >
          {computedImgUrl && !imgError ? (
            <div className="lsm-preview-inner">
              <img
                src={computedImgUrl}
                className="lsm-img"
                alt={slide.title || `Slide ${index + 1}`}
                onError={() => setImgError(true)}
                draggable={false}
              />
              {slide.visible === false && (
                <>
                  <div className="lsm-hidden-mask" />
                  <div className="lsm-hidden-badge">
                    <span className="material-symbols-outlined">
                      visibility_off
                    </span>
                    Hidden
                  </div>
                </>
              )}
            </div>
          ) : (
            <div className="lsm-placeholder">
              <span className="material-symbols-outlined">
                image_not_supported
              </span>
              <span className="lsm-placeholder-text">{placeholder}</span>
              {computedImgUrl && (
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => {
                    setImgError(false);
                    setRetryTick((x) => x + 1);
                  }}
                >
                  Retry
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
});

LessonSlidesManager.propTypes = {
  kind: PropTypes.string,
  slides: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
      srcIdx: PropTypes.number,
      imageUrl: PropTypes.string,
      title: PropTypes.string,
      visible: PropTypes.bool,
      objectKey: PropTypes.string,
      _rev: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
      etag: PropTypes.string,
      updatedAt: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
    })
  ),
  lessonId: PropTypes.string,
  onTitleChange: PropTypes.func,
  onVisibilityChange: PropTypes.func,
  onDelete: PropTypes.func,
  onReorder: PropTypes.func,
  conversionStatus: PropTypes.shape({
    state: PropTypes.string, // 'idle'|'queued'|'processing'|'done'|'error'
    progress: PropTypes.number, // 0..100 | null
    message: PropTypes.string,
  }),
  onRetryConversionCheck: PropTypes.func, // optional
};
