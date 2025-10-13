// src/components/LessonSlidesManager.js
import React, { useState, memo } from "react";
import PropTypes from "prop-types";
import "../css/lessonSlidesManager.css";

const API_BASE = process.env.REACT_APP_API_BASE;

/**
 * LessonSlidesManager
 * -------------------
 * Pure UI to view/manage rendered slide images (PPT/PPTX only).
 *
 * Props:
 *  - slides: Array<{ id?: string|number, index?: number, imageUrl?: string, title?: string, visible?: boolean, _rev?: number }>
 *  - lessonId?: string
 *  - onTitleChange(id, newTitle)
 *  - onVisibilityChange(id, visible)
 *  - onDelete(id)
 *  - onReorder(fromIndex, toIndex)
 *  - onSave()
 *  - heading?: string
 */
export default function LessonSlidesManager({
  slides = [],
  lessonId,
  onTitleChange = () => {},
  onVisibilityChange = () => {},
  onDelete = () => {},
  onReorder = () => {},
  onSave,
  heading = "Slides",
}) {
  const handleDragStart = (e, index) => {
    e.dataTransfer.setData("text/plain", String(index));
    e.dataTransfer.effectAllowed = "move";
    const row = e.currentTarget.closest(".lsm-row");
    if (row) row.classList.add("dragging");
  };

  const handleDragEnd = (e) => {
    const row = e.currentTarget.closest(".lsm-row");
    if (row) row.classList.remove("dragging");
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
  };

  const handleDrop = (e, dropIndex) => {
    e.preventDefault();
    const dragIndex = parseInt(e.dataTransfer.getData("text/plain"), 10);
    if (Number.isNaN(dragIndex) || dragIndex === dropIndex) return;
    if (dropIndex < 0 || dropIndex >= slides.length) return;
    onReorder(dragIndex, dropIndex);
  };

  return (
    <div className="lsm">
      <div className="lsm-toolbar">
        <h4 className="lsm-heading">{heading}</h4>
        {onSave && (
          <button className="btn btn-primary" onClick={onSave} type="button">
            Save
          </button>
        )}
      </div>

      <div className="lsm-list">
        {slides.map((s, index) => {
          const rowId = s.id ?? index; // stable fallback if no id provided
          return (
            <SlideRow
              key={`${lessonId || "no-lesson"}-${s.index ?? rowId}`} // stable composite key
              index={index}
              rowId={rowId}
              lessonId={lessonId}
              slide={s}
              onTitleChange={onTitleChange}
              onVisibilityChange={onVisibilityChange}
              onDelete={onDelete}
              onReorder={onReorder}
              handleDragStart={handleDragStart}
              handleDragEnd={handleDragEnd}
              handleDragOver={handleDragOver}
              handleDrop={handleDrop}
            />
          );
        })}

        {slides.length === 0 && (
          <div className="lsm-empty">
            <div className="lsm-empty-icon">
              <span className="material-symbols-outlined">slideshow</span>
            </div>
            <div className="lsm-empty-panel">
              <div className="lsm-empty-text">
                No slides to display yet. Add a PPTX in “Add Lesson”, then come back here to manage.
              </div>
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
  handleDragOver,
  handleDrop,
}) {
  const [imgError, setImgError] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [retryTick, setRetryTick] = useState(0);

  const visible = slide.visible !== false;
  const placeholder = `Slide ${index + 1}`;

  // Prefer server-provided index when available; fall back to current array index.
  const effectiveIndex = slide.index ?? index;

  // Stable cache-buster: only changes when parent passes a new revision/etag/updatedAt
  const bust = slide._rev ?? slide.etag ?? slide.updatedAt ?? 0;

  // If caller didn't give imageUrl, build it from server slide stream using effective index.
  let computedImgUrl =
    slide.imageUrl ??
    (lessonId != null && effectiveIndex != null
      ? `${API_BASE}/api/media/lesson/${lessonId}/slide/${effectiveIndex}${
          bust ? `?b=${encodeURIComponent(bust)}` : ""
        }`
      : null);

  // Local retry helper to bust cache without changing server revision
  if (computedImgUrl && retryTick > 0) {
    computedImgUrl += (computedImgUrl.includes("?") ? "&" : "?") + `r=${retryTick}`;
  }

  return (
    <div
      className="lsm-row"
      data-index={index}
      onDragOver={handleDragOver}
      onDrop={(e) => handleDrop(e, index)}
    >
      {/* Delete */}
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

      {/* Drag handle */}
      <div
        className="lsm-drag"
        role="button"
        tabIndex={0}
        aria-label="Reorder slide"
        aria-grabbed={isDragging ? "true" : "false"}
        draggable
        onDragStart={(e) => {
          setIsDragging(true);
          handleDragStart(e, index);
        }}
        onDragEnd={(e) => {
          setIsDragging(false);
          handleDragEnd(e);
        }}
        onKeyDown={(e) => {
          // keyboard fallback (Alt+ArrowUp/Down)
          if (e.altKey && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
            e.preventDefault();
            const to =
              e.key === "ArrowUp"
                ? Math.max(0, index - 1)
                : Math.min(
                    Number(
                      e.currentTarget?.closest(".lsm-list")?.children?.length ?? 1
                    ) - 1,
                    index + 1
                  );
            if (to !== index) onReorder(index, to);
          }
        }}
        title="Drag to reorder (Alt+↑/↓ to move)"
      >
        <span className="material-symbols-outlined">drag_indicator</span>
      </div>

      {/* Slide panel */}
      <div className="lsm-panel">
        <div className="lsm-controls">
          <div className="lsm-title-wrap">
            <label className="lsm-title-label">{placeholder} Title:</label>
            <input
              type="text"
              className="lsm-title-input"
              value={slide.title ?? ""} // controlled
              onChange={(e) => onTitleChange(rowId, e.target.value)}
              placeholder={`${placeholder} title…`}
            />
          </div>

          <div
            className="lsm-vis-wrap"
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === " " || e.key === "Enter") {
                e.preventDefault();
                onVisibilityChange(rowId, !visible);
              }
            }}
          >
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
        </div>

        <div
          className="lsm-preview"
          onDragStart={(e) => {
            // prevent the preview image becoming the drag "ghost"
            if (e.target.tagName === "IMG") e.preventDefault();
          }}
        >
          {computedImgUrl && !imgError ? (
            <div className="lsm-preview-inner">
              {/* eslint-disable-next-line jsx-a11y/alt-text */}
              <img
                src={computedImgUrl}
                className="lsm-img"
                alt={slide.title || `Slide ${effectiveIndex + 1}`}
                onError={() => setImgError(true)}
                draggable={false}
              />
              {visible === false && <div className="lsm-hidden-mask">Hidden</div>}
            </div>
          ) : (
            <div className="lsm-placeholder">
              <span className="material-symbols-outlined">image_not_supported</span>
              <span className="lsm-placeholder-text">{placeholder}</span>
              {computedImgUrl && (
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => {
                    // Clear error and nudge local cache-buster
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

        <div className="lsm-status">
          <span
            className={`lsm-status-pill ${visible ? "is-visible" : "is-hidden"}`}
            aria-pressed={visible ? "true" : "false"}
          >
            <span className="material-symbols-outlined">
              {visible ? "visibility" : "visibility_off"}
            </span>
            {visible ? "Visible" : "Hidden"}
          </span>
        </div>
      </div>
    </div>
  );
});

LessonSlidesManager.propTypes = {
  slides: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
      index: PropTypes.number,
      imageUrl: PropTypes.string,
      title: PropTypes.string,
      visible: PropTypes.bool,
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
  onSave: PropTypes.func,
  heading: PropTypes.string,
};
