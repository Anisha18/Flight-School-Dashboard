/**
 * addLesson (Draft-only)
 * ----------------------
 * Local-only popup to stage a new lesson for the currently selected module.
 * Parent persists drafts when "Save Course" is clicked.
 */

import { useEffect, useMemo, useState } from "react";
import "../css/addModule.css"; // reuse same styles

const ALLOWED_EXT = [".mp4", ".pdf", ".pptx"];
const ALLOWED_MIME = new Set([
  "video/mp4",
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
]);

export default function AddLesson({
  visible,
  existingTitles = [],     // lesson titles in this module (persisted + drafts)
  onClose,
  onAddDraft,              // ({ title, file }) => void
}) {
  const [title, setTitle] = useState("");
  const [file, setFile] = useState(null);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [banner, setBanner] = useState("");

  useEffect(() => {
    if (!visible) return;
    setTitle("");
    setFile(null);
    setErrors({});
    setBanner("");
  }, [visible]);

  const titleClash = useMemo(() => {
    const t = title.trim().toLowerCase();
    return t && existingTitles.some((x) => String(x).trim().toLowerCase() === t);
  }, [title, existingTitles]);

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
      setBanner(v.message);
      setFile(null);
    } else {
      setErrors((prev) => { const p = { ...prev }; delete p.file; return p; });
      setBanner("");
      setFile(f);
    }
  };

  const onPick = (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const v = validateFile(f);
    if (!v.ok) {
      setErrors((prev) => ({ ...prev, file: v.message }));
      setBanner(v.message);
      setFile(null);
    } else {
      setErrors((prev) => { const p = { ...prev }; delete p.file; return p; });
      setBanner("");
      setFile(f);
    }
  };

  const validate = () => {
    const e = {};
    let b = "";

    if (!title.trim()) {
      e.title = "Lesson title is required.";
      b = "Lesson title is required.";
    } else if (titleClash) {
      e.title = "A lesson with this title already exists in this module.";
      b = "A lesson with this title already exists in this module.";
    }

    if (file) {
      const v = validateFile(file);
      if (!v.ok) {
        e.file = v.message;
        if (!b) b = v.message;
      }
    }

    setErrors(e);
    setBanner(b);
    return Object.keys(e).length === 0;
  };

  const handleSave = () => {
    if (!validate()) return;
    setBusy(true);
    onAddDraft?.({ title: title.trim(), file });
    setBusy(false);
    onClose?.();
  };

  if (!visible) return null;

  return (
    <div className="amodal-backdrop" onClick={onClose}>
      <div className="amodal" onClick={(e) => e.stopPropagation()}>
        <div className="amodal-head">
          <h3>Add Lesson</h3>
          <button className="amodal-close" aria-label="Close" onClick={onClose}>×</button>
        </div>

        {banner && <div className="amodal-alert amodal-alert-error">{banner}</div>}

        <div className="amodal-body">
          <label className="amodal-label">Lesson Title</label>
          <input
            className={`amodal-input ${errors.title ? "is-invalid" : ""}`}
            placeholder="Eg. Medium Level Turns"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (errors.title) {
                setErrors((p) => { const q = { ...p }; delete q.title; return q; });
              }
              if (banner) setBanner("");
            }}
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

            {/* no inline error; banner handles it */}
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
          <button className="btn btn-outline amodal-btn-equal" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary amodal-btn-equal" onClick={handleSave} disabled={busy}>
            {busy ? "Saving…" : "Save"}
          </button>
        </div>
      </div>
    </div>
  );
}
