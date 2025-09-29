/**
 * AddModule (Draft-only)
 * ----------------------
 * Creates a LOCAL draft (no API calls). The parent persists drafts
 * when "Save Course" is clicked.
 *
 * Props:
 * - visible
 * - courseId                (unused here; kept for signature compatibility)
 * - existingTitles: string[] (to prevent duplicates client-side)
 * - onClose()
 * - onAddDraft({ title, lessonTitle, file })
 */

import { useEffect, useMemo, useState } from "react";
import "../css/addModule.css";

// Allowed file types
const ALLOWED_EXT = [".mp4", ".pdf", ".pptx"];
const ALLOWED_MIME = new Set([
  "video/mp4",
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
]);

export default function AddModule({
  visible,
  courseId, // not used in draft mode
  existingTitles = [],
  onClose,
  onAddDraft,
}) {
  const [moduleTitle, setModuleTitle] = useState("");
  const [lessonTitle, setLessonTitle] = useState("");
  const [file, setFile] = useState(null);

  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [serverErr, setServerErr] = useState("");

  // Reset state when opening
  useEffect(() => {
    if (!visible) return;
    setModuleTitle("");
    setLessonTitle("");
    setFile(null);
    setErrors({});
    setServerErr("");
  }, [visible]);

  // Duplicate check (case + spacing insensitive)
  const titleClash = useMemo(() => {
    const t = moduleTitle.trim().toLowerCase();
    return t && existingTitles.some((x) => String(x).trim().toLowerCase() === t);
  }, [moduleTitle, existingTitles]);

  const validateFile = (f) => {
    if (!f) return { ok: true };
    const name = f.name.toLowerCase();
    const extOk = ALLOWED_EXT.some((ext) => name.endsWith(ext));
    const mimeOk = ALLOWED_MIME.has(f.type) || f.type === "";
    if (!extOk || !mimeOk)
      return { ok: false, message: "Only .mp4, .pdf, .pptx files are allowed." };
    return { ok: true };
  };

  const onDrop = (e) => {
    e.preventDefault();
    const f = e.dataTransfer.files?.[0];
    if (!f) return;
    const v = validateFile(f);
    if (!v.ok) {
      setErrors((prev) => ({ ...prev, file: v.message }));
      setFile(null);
    } else {
      setErrors((prev) => {
        const p = { ...prev };
        delete p.file;
        return p;
      });
      setFile(f);
    }
  };

  const onPick = (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const v = validateFile(f);
    if (!v.ok) {
      setErrors((prev) => ({ ...prev, file: v.message }));
      setFile(null);
    } else {
      setErrors((prev) => {
        const p = { ...prev };
        delete p.file;
        return p;
      });
      setFile(f);
    }
  };

  const validate = () => {
    const e = {};
    if (!moduleTitle.trim()) e.moduleTitle = "Module title is required.";
    else if (titleClash)
      e.moduleTitle = "That module name already exists in this course.";
    if (file) {
      const v = validateFile(file);
      if (!v.ok) e.file = v.message;
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSave = () => {
    if (!validate()) return;
    setBusy(true);
    onAddDraft?.({
      title: moduleTitle.trim(),
      lessonTitle: lessonTitle.trim() || "",
      file,
    });
    setBusy(false);
    onClose?.();
  };

  if (!visible) return null;

  return (
    <div className="amodal-backdrop" onClick={onClose}>
      <div className="amodal" onClick={(e) => e.stopPropagation()}>
        <div className="amodal-head">
          <h3>Add Module</h3>
          <button className="amodal-close" aria-label="Close" onClick={onClose}>
            ×
          </button>
        </div>

        {serverErr && (
          <div className="amodal-alert amodal-alert-error">{serverErr}</div>
        )}

        <div className="amodal-body">
          <label className="amodal-label">Module Title</label>
          <input
            className={`amodal-input ${errors.moduleTitle ? "is-invalid" : ""}`}
            placeholder="Eg. Pre Solo"
            value={moduleTitle}
            onChange={(e) => {
              const v = e.target.value;
              setModuleTitle(v);
              if (errors.moduleTitle) {
                setErrors((prev) => {
                  const p = { ...prev };
                  delete p.moduleTitle;
                  return p;
                });
              }
              if (serverErr) setServerErr("");
            }}
          />
          {errors.moduleTitle && (
            <div className="amodal-error">{errors.moduleTitle}</div>
          )}

          <div className="amodal-field-gap" />

          <label className="amodal-label">Lesson Title</label>
          <input
            className="amodal-input"
            placeholder="Eg. Medium Level Turns"
            value={lessonTitle}
            onChange={(e) => setLessonTitle(e.target.value)}
          />

          <div className="amodal-field-gap" />

          <div className="amodal-upload-outer">
            <div
              className={`amodal-upload ${errors.file ? "is-invalid" : ""}`}
              onDragOver={(e) => e.preventDefault()}
              onDrop={onDrop}
            >
              <div className="amodal-upload-inner">
                <div className="amodal-upload-title">Drag and Drop</div>
                <div className="amodal-upload-sub">Or click to upload</div>
                <div className="amodal-upload-hint">
                  Accepted File Type: mp4, pdf, pptx
                </div>
              </div>
              <input
                type="file"
                className="amodal-file-input"
                onChange={onPick}
                accept=".mp4,.pdf,.pptx"
              />
            </div>

            {errors.file && <div className="amodal-error">{errors.file}</div>}

            {file && (
              <div className="amodal-filechip">
                <span className="amodal-filechip-name">{file.name}</span>
                <button
                  type="button"
                  className="amodal-filechip-x"
                  onClick={() => setFile(null)}
                  aria-label="Remove file"
                >
                  ×
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="amodal-actions amodal-actions-equal">
          <button className="btn btn-outline amodal-btn-equal" onClick={onClose}>
            Cancel
          </button>
          <button
            className="btn btn-primary amodal-btn-equal"
            onClick={handleSave}
            disabled={busy}
          >
            {busy ? "Saving…" : "Save"}
          </button>
        </div>
      </div>
    </div>
  );
}
