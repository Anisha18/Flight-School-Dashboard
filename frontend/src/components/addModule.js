/**
 * AddModule
 * ----------
 * Modal to create a new Module (and optional first Lesson) for a given Course.
 *
 * UX notes:
 * - Validates module title (required + duplicate within course)
 * - Validates file type if a file is picked/dropped (mp4/pdf/pptx only)
 * - Adds the module, then (optionally) creates the first lesson
 * - Clears inline/server errors as users type
 *
 * Data flow:
 * - 'existingTitles' is used client-side to prevent duplicate module names
 * - Backend route '/api/course/:courseId/modules' is expected to append
 *   'order' at the end automatically. 
 */

import { useEffect, useMemo, useState } from "react";
import axios from "axios";
import "../css/addModule.css";

const API_BASE = process.env.REACT_APP_API_BASE;

/** Allowed file types for the drag-and-drop/upload area */
const ALLOWED_EXT = [".mp4", ".pdf", ".pptx"];
const ALLOWED_MIME = new Set([
  "video/mp4",
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
]);

/**
 * @param {boolean}   visible         Controls mount/visibility of the drawer
 * @param {string}    courseId        MongoDB id of the course we add into
 * @param {string[]}  existingTitles  Existing module titles (for duplicate check)
 * @param {Function}  onClose         Called when the user closes the modal
 * @param {Function}  onSaved         Called after successful save (parent refresh)
 */
export default function AddModule({
  visible,
  courseId,
  existingTitles = [],
  onClose,
  onSaved,
}) {
  // --- Form fields ---
  const [moduleTitle, setModuleTitle] = useState("");
  const [lessonTitle, setLessonTitle] = useState("");
  const [file, setFile] = useState(null);

  // --- UI/Validation state ---
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [serverErr, setServerErr] = useState("");

  /**
   * When modal opens, reset form state so we never carry over previous inputs.
   */
  useEffect(() => {
    if (!visible) return;
    setModuleTitle("");
    setLessonTitle("");
    setFile(null);
    setErrors({});
    setServerErr("");
  }, [visible]);

  /**
   * Cheap, reactive duplicate check against titles we already have.
   * Normalizes spacing/case to avoid false negatives.
   */
  const titleClash = useMemo(() => {
    const t = moduleTitle.trim().toLowerCase();
    return t && existingTitles.some((x) => String(x).trim().toLowerCase() === t);
  }, [moduleTitle, existingTitles]);

  /**
   * Validate a dropped/picked file purely on extension + MIME.
   * MIME can be an empty string in some browsers—so allow it if extension passes.
   */
  const validateFile = (f) => {
    if (!f) return { ok: true };
    const name = f.name.toLowerCase();
    const extOk = ALLOWED_EXT.some((ext) => name.endsWith(ext));
    const mimeOk = ALLOWED_MIME.has(f.type) || f.type === "";
    if (!extOk || !mimeOk)
      return { ok: false, message: "Only .mp4, .pdf, .pptx files are allowed." };
    return { ok: true };
  };

  /** Handle drag-and-drop file selection */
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

  /** Handle file picked via the hidden input */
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

  /**
   * Synchronous client-side validation prior to saving.
   * - moduleTitle: required + cannot duplicate in same course
   * - file: optional, but must match allowed types if present
   */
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

  /**
   * Save handler:
   * 1) Create Module (server should append order). 
   * 2) If a Lesson title was provided, fetch the course, locate new module, then create Lesson.
   * 3) Notify parent to refresh and close drawer.
   */
  const handleSave = async () => {
    if (!validate() || !courseId) return;

    setBusy(true);
    setServerErr("");

    try {
      // Create module
      await axios.post(`${API_BASE}/api/course/${courseId}/modules`, {
        title: moduleTitle.trim(),
      });

      // Optional: create first lesson
      if (lessonTitle.trim()) {
        // Re-fetch course to get the new module id by title
        const { data: course } = await axios.get(
          `${API_BASE}/api/course/${courseId}`
        );

        const mod = (course?.modules || []).find(
          (m) =>
            String(m.title).trim().toLowerCase() ===
            moduleTitle.trim().toLowerCase()
        );

        if (mod) {
          await axios.post(
            `${API_BASE}/api/course/modules/${mod._id}/lessons`,
            { title: lessonTitle.trim() }
          );
        }
      }

      // NOTE: If you later wire actual asset uploads, do it here (after module/lesson creation).
      // Example: use a signed URL or upload endpoint, attach to the created lesson/module, etc.

      onSaved?.(); // Let parent refresh its view
      onClose?.(); // Close the drawer
    } catch (err) {
      const msg = err?.response?.data?.message || "Failed to create module.";
      setServerErr(msg);
    } finally {
      setBusy(false);
    }
  };

  if (!visible) return null;

  return (
    <div className="amodal-backdrop" onClick={onClose}>
      <div className="amodal" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="amodal-head">
          <h3>Add Module</h3>
          <button className="amodal-close" aria-label="Close" onClick={onClose}>
            ×
          </button>
        </div>

        {/* Server-side error banner */}
        {serverErr && (
          <div className="amodal-alert amodal-alert-error">{serverErr}</div>
        )}

        {/* Body */}
        <div className="amodal-body">
          {/* Module title */}
          <label className="amodal-label">Module Title</label>
          <input
            className={`amodal-input ${errors.moduleTitle ? "is-invalid" : ""}`}
            placeholder="Eg. Pre Solo"
            value={moduleTitle}
            onChange={(e) => {
              const v = e.target.value;
              setModuleTitle(v);

              // Clear inline + server errors while typing for a smoother UX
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

          {/* Optional first lesson title */}
          <label className="amodal-label">Lesson Title</label>
          <input
            className="amodal-input"
            placeholder="Eg. Medium Level Turns"
            value={lessonTitle}
            onChange={(e) => setLessonTitle(e.target.value)}
          />

          <div className="amodal-field-gap" />

          {/* Upload area (optional) */}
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

              {/* Transparent input that captures click-to-upload */}
              <input
                type="file"
                className="amodal-file-input"
                onChange={onPick}
                accept=".mp4,.pdf,.pptx"
              />
            </div>

            {errors.file && <div className="amodal-error">{errors.file}</div>}

            {/* Selected file chip */}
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

        {/* Footer actions (equal-width buttons) */}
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
