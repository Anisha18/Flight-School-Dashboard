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
  conversionStatus = { state: "idle", progress: null, message: "" },
  onRetryConversionCheck = () => {},
}) {
  const listRef = useRef(null);
  const isSlidesKind = !kind || kind === "ppt" || kind === "pptx";
  if (!isSlidesKind) return null;

  // --- DnD helpers 
  const setDragPayload = (dt, index) => {
    const v = String(index);
    try { dt.setData("application/x-lsm-index", v); } catch {}
    try { dt.setData("text/plain", v); } catch {}
  };
  const getDragPayload = (dt) => {
    const a = dt.getData("application/x-lsm-index");
    if (a) return parseInt(a, 10);
    const b = dt.getData("text/plain");
    if (b) return parseInt(b, 10);
    return NaN;
  };
  const handleListDragOver = (e) => { e.preventDefault(); e.dataTransfer.dropEffect = "move"; };
  const handleListDrop = (e) => {
    e.preventDefault();
    const from = getDragPayload(e.dataTransfer);
    if (!Number.isInteger(from)) return;
    const rows = Array.from(listRef.current?.querySelectorAll(".lsm-row") || []);
    if (rows.length === 0) return;
    const y = e.clientY;
    let to = rows.length - 1;
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i].getBoundingClientRect();
      const mid = r.top + r.height / 2;
      if (y < mid) { to = i; break; }
    }
    if (from !== to) onReorder(from, to);
  };
  const handleDragStart = (e, index) => {
    setDragPayload(e.dataTransfer, index);
    const row = e.currentTarget.closest(".lsm-row");
    if (row) row.classList.add("dragging");
  };
  const handleDragEnd = (e) => {
    const row = e.currentTarget.closest(".lsm-row");
    if (row) row.classList.remove("dragging");
  };
  const handleDropOnRow = (e, dropIndex) => { e.preventDefault(); const from = getDragPayload(e.dataTransfer); if (!Number.isInteger(from)) return; if (from !== dropIndex) onReorder(from, dropIndex); };
  const handleDragOverRow = (e) => { e.preventDefault(); e.dataTransfer.dropEffect = "move"; };

  const showProgress = slides.length === 0 && (kind === "ppt" || kind === "pptx");

  return (
    <div className="lsm">
      <div
        className="lsm-list"
        ref={listRef}
        onDragOver={handleListDragOver}
        onDrop={handleListDrop}
      >
        {/* Progress / empty */}
        {showProgress && (
          <div className="lsm-empty">
            <div className="lsm-empty-icon">
              <span className="material-symbols-outlined">hourglass_top</span>
            </div>
            <div className="lsm-empty-panel">
              <div className="lsm-empty-col">
                <div className="lsm-empty-title">Converting slides…</div>

                {/* Determinate if % is known, otherwise indeterminate */}
                {typeof conversionStatus.progress === "number" ? (
                  <div className="lsm-progress">
                    <div className="lsm-progress-bar" style={{ width: `${conversionStatus.progress}%` }} />
                  </div>
                ) : (
                  <div className="lsm-progress lsm-progress--indeterminate">
                    <div className="lsm-progress-bar" />
                  </div>
                )}

                <div className="lsm-empty-sub">
                  {conversionStatus.state === "error"
                    ? (conversionStatus.message || "Still converting in the background.")
                    : (conversionStatus.message || "We’ll refresh automatically. You can continue editing.")}
                </div>

                <div className="lsm-empty-actions">
                  <button className="btn" onClick={onRetryConversionCheck}>
                    Retry Now
                  </button>
                </div>
              </div>
            </div>
          </div>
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
              handleDragStart={handleDragStart}
              handleDragEnd={handleDragEnd}
              handleDragOverRow={handleDragOverRow}
              handleDropOnRow={handleDropOnRow}
              total={slides.length}
            />
          );
        })}

        {/* If not converting and still no slides (unlikely), show the old empty */}
        {!showProgress && slides.length === 0 && (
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

const SlideRow = memo(function SlideRow({
  index,
  rowId,
  lessonId,
  slide,
  onTitleChange,
  onVisibilityChange,
  onDelete,
  onReorder,
  handleDragStart,
  handleDragEnd,
  handleDragOverRow,
  handleDropOnRow,
  total,
}) {
  const [imgError, setImgError] = useState(false);
  const [retryTick, setRetryTick] = useState(0);

  const visible = slide.visible !== false;
  const placeholder = `Page ${index + 1}`;

  const effectiveIndex = Number.isFinite(slide.srcIdx) ? slide.srcIdx : index;
  const bust = slide._rev ?? slide.etag ?? slide.updatedAt ?? 0;

  const previewUrl = slide.objectKey
    ? `${API_BASE}/api/media/object/${encodeURIComponent(slide.objectKey)}/stream`
    : (lessonId != null
        ? `${API_BASE}/api/media/lesson/${lessonId}/slide/${effectiveIndex}`
        : null);

  let computedImgUrl = previewUrl;
  if (computedImgUrl) {
    const sep = computedImgUrl.includes("?") ? "&" : "?";
    const rev = bust;
    computedImgUrl += `${sep}b=${encodeURIComponent(rev)}`;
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
      onDragOver={handleDragOverRow}
      onDrop={(e) => handleDropOnRow(e, index)}
    >
      <button
        type="button"
        className="lsm-del"
        title="Delete slide"
        aria-label={`Delete ${placeholder}`}
        onClick={() => onDelete(rowId)}
        onKeyDown={(e) => { if (e.key === "Delete" || e.key === "Backspace") { e.preventDefault(); onDelete(rowId); } }}
      >
        <span className="material-symbols-outlined">remove</span>
      </button>

      <div
        className="lsm-drag"
        role="button"
        tabIndex={0}
        aria-label="Reorder slide"
        draggable
        onDragStart={(e) => handleDragStart(e, index)}
        onDragEnd={handleDragEnd}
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
            <button className="lsm-ord-btn" onClick={moveUp} disabled={index === 0} title="Move up">
              <span className="material-symbols-outlined">arrow_upward</span>
            </button>
            <button className="lsm-ord-btn" onClick={moveDown} disabled={index === total - 1} title="Move down">
              <span className="material-symbols-outlined">arrow_downward</span>
            </button>
            <label className="lsm-move-to">
              <span>Pos</span>
              <select value={index} onChange={(e) => moveTo(parseInt(e.target.value, 10))}>
                {Array.from({ length: total }, (_, i) => (
                  <option key={i} value={i}>{i + 1}</option>
                ))}
              </select>
            </label>
          </div>
        </div>

        <div className="lsm-preview" onDragStart={(e) => { if (e.target.tagName === "IMG") e.preventDefault(); }}>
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
                    <span className="material-symbols-outlined">visibility_off</span>
                    Hidden
                  </div>
                </>
              )}
            </div>
          ) : (
            <div className="lsm-placeholder">
              <span className="material-symbols-outlined">image_not_supported</span>
              <span className="lsm-placeholder-text">{placeholder}</span>
              {computedImgUrl && (
                <button type="button" className="btn btn-outline" onClick={() => { setImgError(false); setRetryTick((x) => x + 1); }}>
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
  slides: PropTypes.arrayOf(PropTypes.shape({
    id: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
    srcIdx: PropTypes.number,
    imageUrl: PropTypes.string,
    title: PropTypes.string,
    visible: PropTypes.bool,
    objectKey: PropTypes.string,
    _rev: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
    etag: PropTypes.string,
    updatedAt: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
  })),
  lessonId: PropTypes.string,
  onTitleChange: PropTypes.func,
  onVisibilityChange: PropTypes.func,
  onDelete: PropTypes.func,
  onReorder: PropTypes.func,
  conversionStatus: PropTypes.shape({
    state: PropTypes.string,     // 'idle'|'processing'|'done'|'error'
    progress: PropTypes.number,  // 0..100 | null
    message: PropTypes.string,
  }),
  onRetryConversionCheck: PropTypes.func,
};
