import React, { useState, useEffect, useMemo, useRef } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import "../css/newCourseCreate.css";
import SuccessMessage from "./successMessage.js";
import Toast from "../components/toast.js";
import Select, { components } from "react-select";

const IconBack = () => (
  <span className="material-symbols-outlined">arrow_back</span>
);

// Allowed file types and size limit
const ALLOWED_EXT = [".mp4", ".pdf", ".ppt", ".pptx"];
const ALLOWED_MIME = new Set([
  "video/mp4",
  "application/pdf",
  "application/vnd.ms-powerpoint",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
]);
const MAX_BYTES = 1024 * 1024 * 1024; // 1GB
// Custom Select component to only show placeholder
const NoSingleValue = (props) => (
  <components.Placeholder {...props}>
    {props.selectProps.placeholder}
  </components.Placeholder>
);
// NewCourseCreate component for creating a new course
export default function NewCourseCreate() {
  const API_BASE = process.env.REACT_APP_API_BASE;

  const [courseTitle, setCourseTitle] = useState("");
  const [moduleTitle, setModuleTitle] = useState("");
  const [lessonTitle, setLessonTitle] = useState("");
  const [file, setFile] = useState(null);
// Component state
  const [groups, setGroups] = useState([]);
  const [selectedGroups, setSelectedGroups] = useState([]);

  const [successMsg, setSuccessMsg] = useState({ show: false, text: "" });
  const [errorMsg, setErrorMsg] = useState({ show: false, text: "" });
  const [canSubmit, setCanSubmit] = useState(false);
  const [busy, setBusy] = useState(false);
  const [fileError, setFileError] = useState("");

  const navigate = useNavigate();
  const fileInputRef = useRef(null);

  // fetch groups
  useEffect(() => {
    axios
      .get(`${API_BASE}/api/groups`)
      .then((res) => setGroups(res.data || []))
      .catch((err) => {
        console.error("Error fetching groups:", err);
        setErrorMsg({ show: true, text: "Failed to load groups." });
      });
  }, [API_BASE]);

  // validation: can submit when course title present
  useEffect(() => {
    setCanSubmit(courseTitle.trim().length > 0 && !busy);
  }, [courseTitle, busy]);

  // Clear uploaded file when lesson title is cleared
  useEffect(() => {
    if (lessonTitle.trim() === "" && file) {
      setFile(null);
      setFileError("");
    }
  }, [lessonTitle]);

  // toggle group
  const handleGroupClick = (groupId) => {
    setSelectedGroups((prev) =>
      prev.includes(groupId)
        ? prev.filter((id) => id !== groupId)
        : [...prev, groupId]
    );
  };

  const handleBackClick = () => navigate("/media");

  // Validate selected file
  const validateFile = (f) => {
    if (!f) return { ok: true };
    if (typeof f.size === "number" && f.size > MAX_BYTES) {
      return { ok: false, message: "File exceeds 1GB limit." };
    }
    const name = (f.name || "").toLowerCase();
    const extOk = ALLOWED_EXT.some((ext) => name.endsWith(ext));
    const t = f.type || "";
    const mimeOk = t === "" ? extOk : ALLOWED_MIME.has(t);
    if (!extOk || !mimeOk) {
      return {
        ok: false,
        message: "Only .mp4, .pdf, .ppt, .pptx files are allowed.",
      };
    }
    return { ok: true };
  };
// Handle file drop event
  const onDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (busy) return;
    const files = e.dataTransfer.files;
    if (!files?.length) return;
    if (files.length > 1) {
      setFile(null);
      setFileError("Please drop a single file.");
      return;
    }
    const f = files[0];
    const v = validateFile(f);
    if (!v.ok) {
      setFile(null);
      setFileError(v.message);
    } else {
      setFileError("");
      setFile(f);
    }
  };
// Handle file selection via input
  const onPick = (e) => {
    if (busy) return;
    const f = e.target.files?.[0];
    if (!f) return;
    const v = validateFile(f);
    if (!v.ok) {
      setFile(null);
      setFileError(v.message);
    } else {
      setFileError("");
      setFile(f);
    }
  };

  // Upload file to server and get metadata
  async function uploadToServer(localFile) {
    if (!localFile) return null;
    const fd = new FormData();
    fd.append("file", localFile); 

    const resp = await fetch(`${API_BASE}/api/media/upload`, {
      method: "POST",
      body: fd,
    });

    if (!resp.ok) {
      const text = await resp.text().catch(() => "");
      throw new Error(text || "Upload failed");
    }

    const json = await resp.json().catch(() => null);
    
    const meta =
      json?.file ??
      (json?.fileName
        ? {
            fileName: json.fileName,
            fileUrl: json.fileUrl || "",
            mime: json.mime,
            size: json.size ?? localFile.size ?? 0,
          }
        : null);

    if (!meta?.fileName || !meta?.mime) {
      throw new Error("Upload response missing fileName/mime.");
    }
    return meta;
  }
// Handle create course action
  const handleCreateCourse = async () => {
    if (!courseTitle.trim()) {
      setErrorMsg({ show: true, text: "Course title is required" });
      return;
    }
    if (file) {
      const v = validateFile(file);
      if (!v.ok) {
        setErrorMsg({ show: true, text: v.message });
        return;
      }
    }
      // proceed to create
    setBusy(true);
    setErrorMsg({ show: false, text: "" });
    setSuccessMsg({ show: false, text: "" });

    try {
      
      let fileMeta = null;
      if (file) {
        fileMeta = await uploadToServer(file);
      }

      
      await axios.post(`${API_BASE}/api/course`, {
        title: courseTitle.trim(),
        moduleTitle: moduleTitle.trim() || undefined,
        lessonTitle: lessonTitle.trim() || undefined,
        accessGroups: selectedGroups,
        file: fileMeta || undefined,
      });

      setSuccessMsg({ show: true, text: "Course created successfully!" });
      
      setCourseTitle("");
      setModuleTitle("");
      setLessonTitle("");
      setFile(null); 
      setSelectedGroups([]);
      setFile(null);
      setFileError("");

     
      setTimeout(() => navigate("/media"), 1200);
    } catch (error) {
      console.error("Error creating course:", error);
      const msg =
        error?.response?.data?.message ||
        error?.message ||
        "Unexpected error while creating course";
      setErrorMsg({ show: true, text: msg });
    } finally {
      setBusy(false);
    }
  };
// Memoized file size hint
  const fileHint = useMemo(
    () => (file ? `${(file.size / 1_048_576).toFixed(1)} MB` : ""),
    [file]
  );
    // Determine if upload is allowed
  const canUpload = lessonTitle.trim().length > 0 && !busy;

  return (
    <div className="dashboard-fsl">
      <div className="dashboard-header">
        <div style={{ display: "flex", alignItems: "center", gap: "20px" }}>
          <button
            className="back-button"
            onClick={handleBackClick}
            disabled={busy}
          >
            <IconBack />
          </button>

          <h3
            className="page-heading-fsl"
            style={{ marginTop: "38px", marginBottom: "3px" }}
          >
            Flight School Library
          </h3>
        </div>
      </div>

      {/* Success */}
      <SuccessMessage
        show={successMsg.show}
        message={successMsg.text}
        onClose={() => setSuccessMsg({ show: false, text: "" })}
      />

      {/* Error */}
      {(errorMsg.show || fileError) && (
        <Toast
          message={fileError || errorMsg.text}
          type="error"
          onClose={() => {
            setErrorMsg({ show: false, text: "" });
            setFileError("");
          }}
        />
      )}

      <div className="course-edit-container-ncc">
        {/* Course Title Section */}
        <div className="course-title-section-ncc">
          <div className="course-title-header-ncc">
            <h2 className="section-header-ncc">Course Title</h2>
            <button
              className={`save-course-btn-ncc ${!canSubmit ? "disabled" : ""}`}
              onClick={handleCreateCourse}
              disabled={!canSubmit}
            >
              {busy ? "Creating…" : "Create Course"}
            </button>
          </div>

          <div className="modules-list-ncc">
            <div className="module-item-ncc">
              <input
                type="text"
                value={courseTitle}
                onChange={(e) => setCourseTitle(e.target.value)}
                className="course-title-input-ncc"
                placeholder="Please enter course title..."
                disabled={busy}
              />
            </div>
          </div>
        </div>

        {/* Student Access Groups */}
        <div className="access-groups-section-ncc">
          <h2 className="section-header-ncc">Student Access Groups</h2>

          <div className="groups-tags-container-ncc">
            {groups
              .filter((g) => selectedGroups.includes(g._id))
              .map((g) => (
                <div
                  key={g._id}
                  className="group-tag-ncc selected"
                  onClick={() => !busy && handleGroupClick(g._id)}
                >
                  {g.name}
                </div>
              ))}

            <div className="group-search-ncc">
              <Select
                isDisabled={busy}
                options={groups
                  .filter((g) => !selectedGroups.includes(g._id))
                  .map((g) => ({ value: g._id, label: g.name }))}
                onChange={(selected) => {
                  if (selected && !selectedGroups.includes(selected.value)) {
                    setSelectedGroups([...selectedGroups, selected.value]);
                  }
                }}
                placeholder="Search here…"
                classNamePrefix="custom-select"
                components={{ SingleValue: NoSingleValue }}
              />
            </div>
          </div>
        </div>

        {/* Module Title (optional) */}
        <div className="modules-section-ncc">
          <h2 className="section-header-ncc">Module Title (optional)</h2>
          <div className="modules-list-ncc">
            <div className="module-item-ncc">
              <input
                type="text"
                value={moduleTitle}
                onChange={(e) => setModuleTitle(e.target.value)}
                className="course-title-input-ncc"
                placeholder="e.g. Pre Solo"
                disabled={busy}
              />
            </div>
          </div>
        </div>

        {/* Lesson Title (optional; used if a file or text title provided) */}
        <div className="lessons-section-ncc">
          <h2 className="section-header-ncc">Lesson Title (optional)</h2>
          <div className="modules-list-ncc">
            <div className="module-item-ncc">
              <input
                type="text"
                value={lessonTitle}
                onChange={(e) => setLessonTitle(e.target.value)}
                className="course-title-input-ncc"
                placeholder="e.g. Medium Level Turns"
                disabled={busy}
              />
            </div>
          </div>
        </div>

        {/* Upload (optional) */}
        <div className="modules-section-ncc">
          <h2 className="section-header-ncc">Upload (optional)</h2>
          <div
            className={`modules-list-ncc ${
              !canUpload ? "disabled-upload" : ""
            }`}
          >
            <div className="upload-button-container-ncc">
              {/* Hidden input */}
              <input
                ref={fileInputRef}
                type="file"
                accept=".mp4,.pdf,.ppt,.pptx"
                onChange={onPick}
                style={{ display: "none" }}
                disabled={!canUpload}
              />

              {/* Visible dropzone */}
              <div
                role="button"
                tabIndex={0}
                className={`upload-dropzone-ncc ${
                  fileError ? "is-invalid" : ""
                }`}
                onClick={() => canUpload && fileInputRef.current?.click()}
                onKeyDown={(e) => {
                  if (canUpload && (e.key === "Enter" || e.key === " ")) {
                    e.preventDefault();
                    fileInputRef.current?.click();
                  }
                }}
                onDragOver={(e) => {
                  if (!canUpload) return;
                  e.preventDefault();
                  e.stopPropagation();
                }}
                onDrop={(e) => canUpload && onDrop(e)}
              >
                <div className="upload-text-main-ncc">
                  Drag and Drop or Click to upload
                </div>
                <div className="upload-text-sub-ncc">
                  Accepted File Type: mp4, pdf, ppt, pptx (≤ 1GB)
                </div>

                {file && (
                  <div className="upload-selected-file-ncc">
                    <span className="file-name">{file.name}</span>
                    {fileHint && (
                      <span className="file-size">• {fileHint}</span>
                    )}
                    <button
                      type="button"
                      className="file-remove-btn"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        if (canUpload) setFile(null);
                      }}
                      aria-label="Remove file"
                      disabled={!canUpload}
                    >
                      ×
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
