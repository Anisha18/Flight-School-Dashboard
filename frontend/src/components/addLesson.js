/**
 * addLesson (Draft-only UI)
 * -------------------------
 * Parent can still do immediate persist (upload + create) by passing an async onAddDraft.
 * This component just validates and returns { title, file }.
 */

import { useEffect, useMemo, useState } from "react";
import "../css/addModule.css"; // reuse same styles

// Accept ppt as well (backend supports both ppt & pptx)
const ALLOWED_EXT = [".mp4", ".pdf", ".ppt", ".pptx"];
const ALLOWED_MIME = new Set([
  "video/mp4",
  "application/pdf",
  "application/vnd.ms-powerpoint",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
]);

export default function AddLesson({
  visible,
  existingTitles = [], // lesson titles in this module (persisted + drafts)
  onClose,
  onAddDraft, // async allowed: ({ title, file }) => Promise<void> | void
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
    setBusy(false);
  }, [visible]);

  const titleClash = useMemo(() => {
    const t = title.trim().toLowerCase();
    return t && existingTitles.some((x) => String(x).trim().toLowerCase() === t);
  }, [title, existingTitles]);

  const validateFile = (f) => {
    if (!f) return { ok: true };

    // 1) Size guard (1GB, matches backend limit)
    const MAX = 1024 * 1024 * 1024; // 1GB
    if (typeof f.size === "number" && f.size > MAX) {
      return { ok: false, message: "File exceeds 1GB limit." };
    }

    // 2) Extension + MIME checks
    const name = f.name?.toLowerCase?.() || "";
    const extOk = ALLOWED_EXT.some((ext) => name.endsWith(ext));

    // Some browsers don’t set a reliable mimetype – allow empty type if extension is OK
    const type = f.type || "";
    const mimeOk = type === "" ? extOk : ALLOWED_MIME.has(type);

    if (!extOk || !mimeOk) {
      return { ok: false, message: "Only .mp4, .pdf, .ppt, .pptx files are allowed." };
    }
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
      setErrors((prev) => {
        const p = { ...prev };
        delete p.file;
        return p;
      });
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
      setErrors((prev) => {
        const p = { ...prev };
        delete p.file;
        return p;
      });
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

  const handleSave = async () => {
    if (!validate()) return;
    try {
      setBusy(true);
      await onAddDraft?.({ title: title.trim(), file }); // allow async
      onClose?.();
    } catch (err) {
      const msg = err?.message || "Failed to save lesson.";
      setBanner(msg);
    } finally {
      setBusy(false);
    }
  };

  if (!visible) return null;

  const canUpload = title.trim().length > 0 && !busy;

  return (
    <div className="amodal-backdrop" onClick={() => !busy && onClose?.()}>
      <div className="amodal" onClick={(e) => e.stopPropagation()}>
        <div className="amodal-head">
          <h3>Add Lesson</h3>
          <button
            className="amodal-close"
            aria-label="Close"
            onClick={onClose}
            disabled={busy}
          >
            ×
          </button>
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
                setErrors((p) => {
                  const q = { ...p };
                  delete q.title;
                  return q;
                });
              }
              if (banner) setBanner("");
            }}
            disabled={busy}
          />

          <div className="amodal-field-gap" />

          <div className="amodal-upload-outer">
            <div
              className={`amodal-upload ${errors.file ? "is-invalid" : ""} ${!canUpload ? "is-disabled" : ""}`}
              onDragOver={(e) => canUpload && e.preventDefault()}
              onDrop={(e) => canUpload && onDrop(e)}
            >
              <div className="amodal-upload-inner">
                <div className="amodal-upload-title">Drag and Drop</div>
                <div className="amodal-upload-sub">Or click to upload</div>
                <div className="amodal-upload-hint">
                  Accepted File Type: mp4, pdf, ppt, pptx
                </div>
              </div>
              <input
                type="file"
                className="amodal-file-input"
                onChange={onPick}
                accept=".mp4,.pdf,.ppt,.pptx"
                disabled={!canUpload} // prevent file pick when disabled
              />
            </div>

            {file && (
              <div className="amodal-filechip">
                <span className="amodal-filechip-name">{file.name}</span>
                <button
                  type="button"
                  className="amodal-filechip-x"
                  onClick={() => !busy && setFile(null)}
                  aria-label="Remove file"
                  disabled={busy}
                >
                  ×
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="amodal-actions amodal-actions-equal">
          <button
            className="btn btn-outline amodal-btn-equal"
            onClick={onClose}
            disabled={busy}
          >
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
