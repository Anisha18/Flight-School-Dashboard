/**
 * AddModule (Draft or Upload-on-save)
 * -----------------------------------
 * Props:
 * - visible
 * - courseId                 (unused here; kept for signature compatibility)
 * - existingTitles: string[] (prevent duplicates client-side)
 * - onClose()
 * - onAddDraft({ title, lessonTitle, file }) // file = File OR server-shaped meta
 *
 * Optional upload props (to mimic AddLesson's “immediate persist” pattern):
 * - uploadOnSave?: boolean = false
 * - uploadUrl?: string = "/api/media/upload"
 * - getAuthHeaders?: () => Record<string,string> = () => ({})
 */

import { useEffect, useMemo, useState } from "react";
import "../css/addModule.css";

// Accept ppt as well (backend supports both ppt & pptx)
const ALLOWED_EXT = [".mp4", ".pdf", ".ppt", ".pptx"];
const ALLOWED_MIME = new Set([
  "video/mp4",
  "application/pdf",
  "application/vnd.ms-powerpoint",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
]);
const MAX_BYTES = 1024 * 1024 * 1024; // 1GB

const norm = (s) => (s ?? "").normalize?.("NFKC").trim().toLowerCase();

export default function AddModule({
  visible,
  courseId, // not used in draft mode
  existingTitles = [],
  onClose,
  onAddDraft,

  // Optional upload controls
  uploadOnSave = false,
  uploadUrl = "/api/media/upload",
  getAuthHeaders = () => ({}),
}) {
  const [moduleTitle, setModuleTitle] = useState("");
  const [lessonTitle, setLessonTitle] = useState("");
  const [file, setFile] = useState(null);

  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [banner, setBanner] = useState("");

  // Reset state when opening
  useEffect(() => {
    if (!visible) return;
    setModuleTitle("");
    setLessonTitle("");
    setFile(null);
    setErrors({});
    setBanner("");
    setBusy(false);
  }, [visible]);

  // Clear uploaded file when lesson title is cleared
  useEffect(() => {
    if (lessonTitle.trim() === "" && file) {
      setFile(null);
      setErrors((prev) => {
        const updated = { ...prev };
        delete updated.file;
        return updated;
      });
      setBanner(""); // clear any banner message
    }
  }, [lessonTitle]);

  // Duplicate check (case/spacing/Unicode insensitive)
  const titleClash = useMemo(() => {
    const t = norm(moduleTitle);
    return t && existingTitles.some((x) => norm(String(x)) === t);
  }, [moduleTitle, existingTitles]);

  const validateFile = (f) => {
    if (!f) return { ok: true };

    if (typeof f.size === "number" && f.size > MAX_BYTES) {
      return { ok: false, message: "File exceeds 1GB limit." };
    }

    const name = f.name?.toLowerCase?.() || "";
    const extOk = ALLOWED_EXT.some((ext) => name.endsWith(ext));
    const type = f.type || "";
    const mimeOk = type === "" ? extOk : ALLOWED_MIME.has(type);

    if (!extOk || !mimeOk) {
      return {
        ok: false,
        message: "Only .mp4, .pdf, .ppt, .pptx files are allowed.",
      };
    }
    return { ok: true };
  };

  const onDrop = (e) => {
    e.preventDefault();
    const files = e.dataTransfer.files;
    if (!files?.length) return;
    if (files.length > 1) {
      setErrors((p) => ({ ...p, file: "Please drop a single file." }));
      setBanner("Please drop a single file.");
      return;
    }
    const f = files[0];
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

    if (!norm(moduleTitle)) {
      e.moduleTitle = "Module title is required.";
      b = "Module title is required.";
    } else if (titleClash) {
      e.moduleTitle = "A module with this title already exists in this course.";
      b = "A module with this title already exists in this course.";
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

  async function uploadFileIfNeeded(localFile) {
    if (!uploadOnSave || !localFile) return null;

    const fd = new FormData();
    fd.append("file", localFile);
    // If your backend accepts path hints (e.g., folder/objectKey), append here.

    const resp = await fetch(uploadUrl, {
      method: "POST",
      headers: { ...getAuthHeaders() }, // DO NOT set Content-Type with FormData
      body: fd,
    });

    if (!resp.ok) {
      const text = await resp.text();
      throw new Error(text || `Upload failed (${resp.status})`);
    }

    const json = await resp.json();
    if (!json?.fileName || !json?.mime) {
      throw new Error("Upload response missing fileName/mime.");
    }

    return {
      fileName: json.fileName,
      fileUrl: json.fileUrl || "",
      mime: json.mime,
      size: json.size ?? localFile.size ?? 0,
    };
  }

  const handleSave = async () => {
    if (!validate()) return;
    try {
      setBusy(true);

      let filePayload = null;
      if (file) {
        filePayload = await uploadFileIfNeeded(file);
      }

      onAddDraft?.({
        title: moduleTitle.trim(),
        lessonTitle: lessonTitle.trim() || "",
        // If uploadOnSave === true, pass server-shaped object.
        // Otherwise keep passing the raw File for parent-side upload.
        file: filePayload ?? file ?? null,
      });

      onClose?.();
    } catch (err) {
      console.error(err);
      setBanner(String(err?.message || "Failed to save module."));
    } finally {
      setBusy(false);
    }
  };

  if (!visible) return null;

  const canUpload = lessonTitle.trim().length > 0 && !busy;

  return (
    <div className="amodal-backdrop" onClick={() => !busy && onClose?.()}>
      <div className="amodal" onClick={(e) => e.stopPropagation()}>
        <div className="amodal-head">
          <h3>Add Module</h3>
          <button
            className="amodal-close"
            aria-label="Close"
            onClick={onClose}
            disabled={busy}
          >
            ×
          </button>
        </div>

        {banner && (
          <div className="amodal-alert amodal-alert-error">{banner}</div>
        )}

        <div className="amodal-body">
          <label className="amodal-label">Module Title</label>
          <input
            className={`amodal-input ${errors.moduleTitle ? "is-invalid" : ""}`}
            placeholder="Eg. Pre Solo"
            value={moduleTitle}
            onChange={(e) => {
              setModuleTitle(e.target.value);
              if (errors.moduleTitle) {
                setErrors((prev) => {
                  const p = { ...prev };
                  delete p.moduleTitle;
                  return p;
                });
              }
              if (banner) setBanner("");
            }}
            disabled={busy}
          />

          <div className="amodal-field-gap" />

          <label className="amodal-label">Lesson Title (optional)</label>
          <input
            className="amodal-input"
            placeholder="Eg. Medium Level Turns"
            value={lessonTitle}
            onChange={(e) => setLessonTitle(e.target.value)}
            disabled={busy}
          />

          <div className="amodal-field-gap" />

          <div className="amodal-upload-outer">
            <div
              className={`amodal-upload ${errors.file ? "is-invalid" : ""} ${
                !canUpload ? "is-disabled" : ""
              }`}
              onDragOver={(e) => canUpload && e.preventDefault()}
              onDrop={(e) => canUpload && onDrop(e)}
            >
              <div className="amodal-upload-inner">
                <div className="amodal-upload-title">Drag and Drop</div>
                <div className="amodal-upload-sub">Or click to upload</div>
                <div className="amodal-upload-hint">
                  Accepted File Type: mp4, pdf, ppt, pptx (≤ 1GB)
                </div>
              </div>

              <input
                type="file"
                key={file ? file.name : "nofile"} // lets users re-pick same file
                className="amodal-file-input"
                onChange={onPick}
                accept=".mp4,.pdf,.ppt,.pptx"
                disabled={!canUpload} // prevent file pick when disabled
              />
            </div>

            {file && (
              <div className="amodal-filechip">
                <span className="amodal-filechip-name">{file.name}</span>
                {typeof file.size === "number" && (
                  <span className="amodal-filechip-size">
                    {(file.size / 1_048_576).toFixed(1)} MB
                  </span>
                )}
                <button
                  type="button"
                  className="amodal-filechip-x"
                  onClick={() => canUpload && setFile(null)}
                  aria-label="Remove file"
                  disabled={!canUpload}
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
