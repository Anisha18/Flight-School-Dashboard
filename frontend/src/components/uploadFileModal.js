import { useEffect, useRef, useState } from "react";
import "../css/addModule.css";
// Allowed file extensions and MIME types
const ALLOWED_EXT = [".mp4", ".pdf", ".ppt", ".pptx"];
const ALLOWED_MIME = new Set([
  "video/mp4",
  "application/pdf",
  "application/vnd.ms-powerpoint",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
]);
// UploadFileModal component for uploading media files
export default function UploadFileModal({
  visible,
  lessonTitle = "",
  onClose,
  onUpload,
}) {
  // Component state
  const [file, setFile] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const inputRef = useRef(null);
  const resetPicker = (clearError = true) => {
    setFile(null);
    if (clearError) setError("");
    if (inputRef.current) {
      inputRef.current.value = "";
    }
  };
// Reset state when modal visibility changes
  useEffect(() => {
    if (!visible) return;
    resetPicker(true);
    setBusy(false);
  }, [visible]);
// Validate selected file
  const validateFile = (f) => {
    if (!f) return { ok: false, message: "Please select a file." };
    const name = (f.name || "").toLowerCase();
    const extOk = ALLOWED_EXT.some((ext) => name.endsWith(ext));
    const type = f.type || "";
    const mimeOk = type === "" ? extOk : ALLOWED_MIME.has(type);
    if (!extOk || !mimeOk)
      return { ok: false, message: "Only .mp4, .pdf, .ppt, .pptx allowed." };
    if (f.size > 1024 * 1024 * 1024)
      return { ok: false, message: "File exceeds 1GB." };
    return { ok: true };
  };
// Handle file selection
  const onPick = (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const v = validateFile(f);
    if (!v.ok) {
      setFile(null);
      setError(v.message);
      if (inputRef.current) inputRef.current.value = "";
    } else {
      setFile(f);
      setError("");
    }
  };
// Handle save/upload action
  const handleSave = async () => {
    if (!file) {
      setError("Please upload a file.");
      if (inputRef.current) inputRef.current.value = "";
      return;
    }
    const fname = (file.name || "").toLowerCase();
    const willConvertSlides = fname.endsWith(".ppt") || fname.endsWith(".pptx");

    try {
      setBusy(true);
      await onUpload({ file, _willConvertSlides: willConvertSlides });
      onClose?.();
    } catch (err) {
      setError(err?.message || "Failed to upload file.");
    } finally {
      setBusy(false);
    }
  };

  if (!visible) return null;
// Check if the selected file is a slide presentation
  const isSlides = file ? /\.(pptx?)$/i.test(file.name) : false;

  return (
    <div className="amodal-backdrop" onClick={() => !busy && onClose?.()}>
      <div className="amodal" onClick={(e) => e.stopPropagation()}>
        <div className="amodal-head">
          <h3>Upload File</h3>
          <button className="amodal-close" onClick={onClose} disabled={busy}>
            ×
          </button>
        </div>

        {error && (
          <div className="amodal-alert amodal-alert-error">{error}</div>
        )}

        <div className="amodal-body">
          <label className="amodal-label">Lesson Title</label>
          <input
            className="amodal-input"
            value={lessonTitle}
            readOnly
            disabled
          />

          <div className="amodal-field-gap" />

          <div className="amodal-upload-outer">
            <div
              className={`amodal-upload ${!file && error ? "is-invalid" : ""} ${
                busy ? "is-disabled" : ""
              }`}
            >
              <div className="amodal-upload-inner">
                <div className="amodal-upload-title">Drag and Drop</div>
                <div className="amodal-upload-sub">Or click to upload</div>
                <div className="amodal-upload-hint">
                  Accepted: mp4, pdf, ppt, pptx
                </div>
              </div>
              <input
                ref={inputRef}
                type="file"
                className="amodal-file-input"
                accept=".mp4,.pdf,.ppt,.pptx"
                disabled={busy}
                onClick={(e) => {
                  e.currentTarget.value = "";
                }}
                onChange={onPick}
              />
            </div>

            {file && (
              <div className="amodal-filechip">
                <span className="amodal-filechip-name">{file.name}</span>
                {isSlides && (
                  <span
                    className="amodal-filechip-note"
                    style={{ marginLeft: 8 }}
                  >
                    {/* optional note for slides */}
                  </span>
                )}
                <button
                  type="button"
                  className="amodal-filechip-x"
                  onClick={() => resetPicker(true)}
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
            {busy ? "Uploading…" : "Upload"}
          </button>
        </div>
      </div>
    </div>
  );
}
