import { useState } from "react";
import "../css/courseInfoEdit.css";

export default function CourseInfoEdit() {
  const [courseTitle, setCourseTitle] = useState("RPL Mass Briefs");

  // Sample data for groups and modules
  const accessGroups = ["RPL Students", "PPL Students", "Instrument Rating"];
  const [selectedGroup, setSelectedGroup] = useState("PPL Students"); // Default selected
  const [selectedModule, setSelectedModule] = useState(null);
  const modules = [
    { id: 1, title: "Pre Solo" },
    { id: 2, title: "Pre Training Area Solo" },
  ];

  const lessons = [
    { id: 1, title: "Climbing" },
    { id: 2, title: "Climbing" },
    { id: 3, title: "Climbing" },
    { id: 4, title: "Climbing" },
    { id: 5, title: "Climbing" },
    { id: 6, title: "Climbing" },
    { id: 7, title: "Climbing" },
    { id: 8, title: "Climbing" },
  ];

  const handleGroupClick = (group) => {
    setSelectedGroup(group);
  };

  const handleModuleClick = (module) => {
    setSelectedModule(module);
  };

  const handleDeleteModule = () => {
    // Logic to delete the selected module
  };

  const handleDeleteCourse = () => {
    // Logic to delete the selected course
  };

  return (
    <div className="course-edit-container-cie">
      {/* Course Title Section */}
      <div className="course-title-section-cie">
        <div className="course-title-header-cie">
          <h2 className="section-header-cie">Course Title</h2>
          <button className="save-course-btn-cie">Save Course</button>
        </div>
        <div className="title-input-container-cie">
          <div className="input-with-edit-cie">
            <input
              type="text"
              value={courseTitle}
              onChange={(e) => setCourseTitle(e.target.value)}
              className="course-title-input-cie"
              placeholder="Enter course title"
            />
            <button className="edit-btn-cie">
              <span className="material-symbols-outlined">edit</span>
            </button>
          </div>
          <button
            onClick={handleDeleteCourse}
            className="delete-course-btn-cie"
          >
            Delete Course
          </button>
        </div>
      </div>

      {/* Student Access Groups Section */}
      <div className="access-groups-section-cie">
        <h2 className="section-header-cie">Student Access Groups</h2>
        <div className="groups-tags-container-cie">
          {accessGroups.map((group, index) => (
            <span
              key={index}
              className={`group-tag-cie ${
                selectedGroup === group ? "selected" : ""
              }`}
              onClick={() => handleGroupClick(group)}
            >
              {group}
            </span>
          ))}
        </div>
      </div>

      {/* Module Section */}
      <div className="modules-section-cie">
        <div className="course-title-header-cie">
          <h2 className="section-header-cie">Module Title</h2>
          <button className="add-module-btn-cie">Add Module</button>
        </div>
        {selectedModule ? (
          // Module Detail View
          <div className="module-detail-view-cie">
            <div className="title-input-container-cie">
              <input
                type="text"
                value={selectedModule.title}
                readOnly
                className="course-title-input-cie"
              />
              <button
                onClick={handleDeleteModule}
                className="delete-course-btn-cie"
              >
                Delete Module
              </button>
            </div>

            {/* Lesson Title Section */}
            <div className="lesson-section-cie">
              <h2 className="section-header-cie">Lesson Title</h2>
              <div className="lessons-list-cie">
                {lessons.map((lesson) => (
                  <div key={lesson.id} className="lesson-item-cie">
                    <div className="input-with-edit-cie">
                      <div className="lesson-content-cie">
                        <h3 className="lesson-title-cie">{lesson.title}</h3>
                      </div>
                      <button className="edit-btn-cie">
                        <span className="material-symbols-outlined">edit</span>
                      </button>
                    </div>
                  </div>
                ))}
                <button className="add-lesson-item-btn-cie">
                  Add New Lesson
                </button>
              </div>
            </div>
          </div>
        ) : (
          // Module List View
          <div className="modules-list-cie">
            {modules.map((module) => (
              <div
                key={module.id}
                className="module-item-cie"
                onClick={() => handleModuleClick(module)}
              >
                <div className="input-with-edit-cie">
                  <div className="module-content-cie">
                    <h3 className="module-title-cie">{module.title}</h3>
                  </div>
                  <button className="edit-btn-cie">
                    <span className="material-symbols-outlined">edit</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
