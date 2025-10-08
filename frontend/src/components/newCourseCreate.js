import React, { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import "../css/newCourseCreate.css";
import SuccessMessage from "./successMessage.js";
import Toast from "../components/toast.js";
import Select, { components } from "react-select";

const IconBack = () => (
  <span className="material-symbols-outlined">arrow_back</span>
);

export default function NewCourseCreate() {
  const API_BASE = process.env.REACT_APP_API_BASE;

  const [courseTitle, setCourseTitle] = useState("");
  const [moduleTitle, setModuleTitle] = useState("");
  const [lessonTitle, setLessonTitle] = useState("");
  const [file, setFile] = useState(null); // New state for file
  const navigate = useNavigate();

  const [groups, setGroups] = useState([]);
  const [selectedGroups, setSelectedGroups] = useState([]);
  const [successMsg, setSuccessMsg] = useState({ show: false, text: "" });
  const [errorMsg, setErrorMsg] = useState({ show: false, text: "" });
  const [canSubmit, setCanSubmit] = useState(false);

  const fileInputRef = useRef(null); // Use ref for file input

  // Fetch groups
  useEffect(() => {
    axios
      .get(`${API_BASE}/api/groups`)
      .then((res) => setGroups(res.data))
      .catch((err) => {
        console.error("Error fetching groups:", err);
        setErrorMsg({ show: true, text: "Failed to load groups." });
      });
  }, [API_BASE]);

  // Toggle group selection
  const handleGroupClick = (groupId) => {
    setSelectedGroups((prev) =>
      prev.includes(groupId)
        ? prev.filter((id) => id !== groupId)
        : [...prev, groupId]
    );
  };

  // Validation
  useEffect(() => {
    setCanSubmit(courseTitle.trim().length > 0 && file !== null); // Validate file
  }, [courseTitle, file]);

  // Navigate back
  const handleBackClick = () => navigate("/media");

  // Handle file upload
  const handleFileSelect = (e) => {
    const selectedFile = e.target.files[0];
    if (selectedFile) {
      setFile(selectedFile);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    const selectedFile = e.dataTransfer.files[0];
    if (selectedFile) {
      setFile(selectedFile);
    }
  };

  const handleDragOver = (e) => {
    e.preventDefault();
  };

  // Programmatically trigger the file input click when the button is clicked
  const handleUploadClick = () => {
    if (fileInputRef.current) {
      fileInputRef.current.click(); // Trigger file input click
    }
  };

  // Create course
  const handleCreateCourse = async () => {
    try {
      const formData = new FormData();
      formData.append("title", courseTitle);
      formData.append("moduleTitle", moduleTitle);
      formData.append("lessonTitle", lessonTitle);
      formData.append("accessGroups", selectedGroups);
      if (file) {
        formData.append("file", file);
      }

      await axios.post(`${API_BASE}/api/course`, formData, {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      });

      setSuccessMsg({ show: true, text: "Course created successfully!" });
      setErrorMsg({ show: false, text: "" });

      // reset
      setCourseTitle("");
      setModuleTitle("");
      setLessonTitle("");
      setFile(null); // Reset file
      setSelectedGroups([]);

      setTimeout(() => navigate("/media"), 1500);
    } catch (error) {
      console.error("Error creating course:", error);
      setSuccessMsg({ show: false, text: "" });

      if (error.response && error.response.status === 400) {
        setErrorMsg({
          show: true,
          text: error.response.data.message || "Course already exists",
        });
      } else {
        setErrorMsg({
          show: true,
          text: "Unexpected error while creating course",
        });
      }
    }
  };

  const NoSingleValue = (props) => {
    return (
      <components.Placeholder {...props}>
        {props.selectProps.placeholder}
      </components.Placeholder>
    );
  };

  return (
    <div className="dashboard-fsl">
      <div className="dashboard-header">
        <div style={{ display: "flex", alignItems: "center", gap: "20px" }}>
          <button className="back-button" onClick={handleBackClick}>
            <IconBack />
          </button>

          <h3
            className="page-heading"
            style={{ marginTop: "42px", marginBottom: "3px" }}
          >
            Flight School Library
          </h3>
        </div>
      </div>

      {/* ✅ Success */}
      <SuccessMessage
        show={successMsg.show}
        message={successMsg.text}
        onClose={() => setSuccessMsg({ show: false, text: "" })}
      />

      {/* ✅ Error */}
      {errorMsg.show && (
        <Toast
          message={errorMsg.text}
          type="error"
          onClose={() => setErrorMsg({ show: false, text: "" })}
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
              Create Course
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
              />
            </div>
          </div>
        </div>

        {/* Student Access Groups */}
        <div className="access-groups-section-ncc">
          <h2 className="section-header-ncc">Student Access Groups</h2>

          <div className="groups-tags-container-ncc">
            {/* Selected groups as tags */}
            {groups
              .filter((g) => selectedGroups.includes(g._id))
              .map((g) => (
                <div
                  key={g._id}
                  className="group-tag-ncc selected"
                  onClick={() => handleGroupClick(g._id)} // deselect
                >
                  {g.name}
                </div>
              ))}

            {/* Inline search dropdown */}
            <div className="group-search-ncc">
              <Select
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
                components={{
                  SingleValue: NoSingleValue,
                }}
              />
            </div>
          </div>
        </div>

        {/* Upload */}
        <div className="modules-section-ncc">
          <h2 className="section-header-ncc">Upload</h2>
          <div
            className="upload-button-container-ncc"
            onDrop={handleDrop}
            onDragOver={handleDragOver}
            onClick={handleUploadClick} // Trigger file input click
          >
            <button className="upload-button-ncc">
              <div className="upload-text-main-ncc">
                Drag and Drop or Click to upload
              </div>
              <div className="upload-text-sub-ncc">
                Accepted File Type: mp4, pdf, pptx
              </div>
            </button>
            <input
              type="file"
              ref={fileInputRef} // Use ref to trigger the click
              style={{ display: "none" }} // Hide the file input
              onChange={handleFileSelect}
            />
          </div>
        </div>

        {/* Module Title */}
        <div className="modules-section-ncc">
          <h2 className="section-header-ncc">Module Title</h2>
          <div className="modules-list-ncc">
            <div className="module-item-ncc">
              <input
                type="text"
                value={moduleTitle}
                onChange={(e) => setModuleTitle(e.target.value)}
                className="course-title-input-ncc"
                placeholder="e.g. Pre Solo"
              />
            </div>
          </div>
        </div>

        {/* Lesson Title */}
        <div className="lessons-section-ncc">
          <h2 className="section-header-ncc">Lesson Title</h2>
          <div className="modules-list-ncc">
            <div className="module-item-ncc">
              <input
                type="text"
                value={lessonTitle}
                onChange={(e) => setLessonTitle(e.target.value)}
                className="course-title-input-ncc"
                placeholder="e.g. Medium Level Turns"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
