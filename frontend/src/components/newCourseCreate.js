import { useState } from "react";
import "../css/newCourseCreate.css";

export default function NewCourseCreate() {
  const [courseTitle, setCourseTitle] = useState("");

  // Sample data for groups and modules
  const accessGroups = ["RPL Students", "PPL Students", "Instrument Rating"];
  const [selectedGroup, setSelectedGroup] = useState("PPL Students"); // Default selected
  const [moduleTitle, setModuleTitle] = useState("");
  const [lessonTitle, setLessonTitle] = useState("");

  const handleGroupClick = (group) => {
    setSelectedGroup(group);
  };

  return (
    <div className="course-edit-container-ncc">
      {/* Course Title Section */}
      <div className="course-title-section-ncc">
        <div className="course-title-header-ncc">
          <h2 className="section-header-ncc">Course Title</h2>
          <button className="save-course-btn-ncc">Preview Course</button>
        </div>
        <div className="title-input-container-ncc">
          <div className="input-with-edit-ncc">
            <input
              type="text"
              value={courseTitle}
              onChange={(e) => setCourseTitle(e.target.value)}
              className="course-title-input-ncc"
              placeholder="Please enter course title..."
            />
            <button className="edit-btn-ncc">
              <span className="material-symbols-outlined">edit</span>
            </button>
          </div>
        </div>
      </div>

      {/* Student Access Groups Section */}
      <div className="access-groups-section-ncc">
        <h2 className="section-header-ncc">Student Access Groups</h2>
        <div className="groups-tags-container-ncc">
          {accessGroups.map((group, index) => (
            <span
              key={index}
              className={`group-tag-ncc ${
                selectedGroup === group ? "selected" : ""
              }`}
              onClick={() => handleGroupClick(group)}
            >
              {group}
            </span>
          ))}
        </div>
      </div>

      {/* Upload Section */}
      <div className="modules-section-ncc">
        <h2 className="section-header-ncc">Upload</h2>
        <div className="modules-list-ncc">
          <div className="upload-button-container-ncc">
            <button className="upload-button-ncc">
              <div className="upload-text-main-ncc">
                Drag and Drop or Click to upload
              </div>
              <div className="upload-text-sub-ncc">
                Accepted File Type: mp4, pdf, pptx
              </div>
            </button>
          </div>
        </div>
      </div>

      {/* Module Section */}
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

      {/* Lesson Title Section */}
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
  );
}
