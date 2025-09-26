import { useEffect, useState } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import axios from "axios";
import "../css/courseInfoEdit.css";
import AddModule from "./addModule";
import SuccessMessage from "./successMessage.js";
import AddModule from "./addModule";

const API_BASE = process.env.REACT_APP_API_BASE;

export default function CourseInfoEdit() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const id = searchParams.get("id"); // courseId from query

  const [course, setCourse] = useState(null);
  const [courseTitle, setCourseTitle] = useState("");
  const [groups, setGroups] = useState([]);
  const [selectedGroups, setSelectedGroups] = useState([]);
  const [selectedModule, setSelectedModule] = useState(null);
  const [moduleInEdit, setModuleInEdit] = useState(null); // module being edited
  const [editedModuleTitle, setEditedModuleTitle] = useState(""); // temp module title
  const [successMsg, setSuccessMsg] = useState({ show: false, text: "" });
  const [showDeleteModuleConfirm, setShowDeleteModuleConfirm] = useState(false);
  const [pendingDeleteModules, setPendingDeleteModules] = useState([]);
  const [lessonInEdit, setLessonInEdit] = useState(null); // lesson ID being edited
  const [editedLessonTitle, setEditedLessonTitle] = useState(""); // temp lesson title


  const [showAddModule, setShowAddModule] = useState(false);

  // ---- Fetch course + groups on mount ----
  useEffect(() => {
    if (id) {
      fetchCourse();
      fetchGroups();
    }
  }, [id]);

  const fetchCourse = async () => {
    try {
      const res = await axios.get(`${API_BASE}/api/course/${id}`);
      setCourse(res.data);
      setCourseTitle(res.data.title || "");
      // store only group IDs for highlighting
      setSelectedGroups((res.data.accessGroups || []).map((g) => g._id));
    } catch (err) {
      console.error("Error fetching course:", err);
    }
  };

  const fetchGroups = async () => {
    try {
      const res = await axios.get(`${API_BASE}/api/groups`);
      setGroups(res.data || []);
    } catch (err) {
      console.error("Error fetching groups:", err);
    }
  };

  // Update module title in course state
  const handleSaveCourse = async () => {
    try {
      // Delete modules from DB
      for (const moduleId of pendingDeleteModules) {
        await axios.delete(`${API_BASE}/api/course/modules/${moduleId}`);
      }

      // Update module if editing
      if (moduleInEdit) {
        await axios.put(`${API_BASE}/api/course/module/${moduleInEdit}`, {
          title: editedModuleTitle
        });
      }

      // Update lesson if editing
      if (lessonInEdit) {
        await axios.put(`${API_BASE}/api/course/lessons/${lessonInEdit}`, {
          title: editedLessonTitle
        });
      }

      // Update course itself
      await axios.put(`${API_BASE}/api/course/${id}`, {
        title: courseTitle,
        accessGroups: selectedGroups,
      });

      // Update frontend state
      const updatedModules = course.modules.map((m) => {
        // Update module title
        const updatedModule = m._id === moduleInEdit ? { ...m, title: editedModuleTitle } : m;

        // Update lesson title inside modules
        if (updatedModule.lessons) {
          updatedModule.lessons = updatedModule.lessons.map((l) =>
            l._id === lessonInEdit ? { ...l, title: editedLessonTitle } : l
          );
        }

        return updatedModule;
      });

      setCourse((prev) => ({
        ...prev,
        title: courseTitle,
        modules: updatedModules,
      }));

      setPendingDeleteModules([]);
      setModuleInEdit(null);
      setEditedModuleTitle("");
      setLessonInEdit(null);
      setEditedLessonTitle("");
      setSuccessMsg({ show: true, text: "Course saved successfully" });
    } catch (err) {
      console.error("Error saving course:", err);
    }
  };

  const handleDeleteCourse = async () => {
    try {
      await axios.delete(`${API_BASE}/api/course/${id}`);
      navigate(-1); // go back
    } catch (err) {
      console.error("Error deleting course:", err);
    }
  };

  // ---- Group Actions ----
  const handleGroupClick = (groupId) => {
    if (selectedGroups.includes(groupId)) {
      setSelectedGroups(selectedGroups.filter((g) => g !== groupId));
    } else {
      setSelectedGroups([...selectedGroups, groupId]);
    }
  };

  // ---- Module Actions ----
  // Module click opens lessons (disable pencil in this view)
  const handleModuleClick = (module) => {
    setSelectedModule(module);
    setModuleInEdit(null); // disable module edit while in lesson view
  };

  const handleAddModule = () => {
    setShowAddModule(true);
  };

  // Handle pencil click
  const handleModuleEditClick = (e, module) => {
    e.stopPropagation(); // prevent triggering module click (lesson view)
    setModuleInEdit(module._id);
    setEditedModuleTitle(module.title);
  };

  // ---- Lesson Actions ----
  const handleAddLesson = async () => {
    if (!selectedModule) return;
    const title = prompt("Enter new lesson title:");
    if (!title) return;
    try {
      await axios.post(`${API_BASE}/api/course/modules/${selectedModule._id}/lessons`, { title });
      fetchCourse();
    } catch (err) {
      console.error("Error adding lesson:", err);
    }
  };

  const handleLessonEditClick = (e, lesson) => {
    e.stopPropagation(); // prevent any parent clicks
    setLessonInEdit(lesson._id);
    setEditedLessonTitle(lesson.title);
  };

  const handleCancelInline = () => {
    setCourseTitle(course?.title || "");
    setSelectedModule(null);
    setSelectedGroups((course?.accessGroups || []).map((g) => g._id));
  };

  if (!course) return <div>Loading course...</div>;

  return (
    <div className="course-edit-container-cie">
      <SuccessMessage
        show={successMsg.show}
        message={successMsg.text}
        onClose={() => setSuccessMsg({ show: false, text: "" })}
      />
      {showDeleteModuleConfirm && (
        <div className="confirm-overlay">
          <div className="confirm-modal">
            <h3 className="confirm-title">
              <span className="confirm-icon" aria-hidden>
                <span className="material-symbols-outlined">warning</span>
              </span>
              Confirm Module Deletion?
            </h3>
            <p>
              Are you sure you want to delete module{" "}
              <strong>{selectedModule?.title}</strong> and all its lessons?
            </p>
            <div className="confirm-buttons">
              <button
                className="btn cancel-btn"
                onClick={() => setShowDeleteModuleConfirm(false)}
              >
                Cancel
              </button>
              <button
                className="btn confirm-btn"
                onClick={() => {
                  if (!selectedModule) return;
                  // Mark this module for deletion
                  setPendingDeleteModules((prev) => [...prev, selectedModule._id]);

                  // Remove it visually from course.modules
                  setCourse((prev) => ({
                    ...prev,
                    modules: prev.modules.filter((m) => m._id !== selectedModule._id),
                  }));

                  setSelectedModule(null);
                  setShowDeleteModuleConfirm(false);
                }}
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Course Title Section */}
      <div className="course-title-section-cie">
        <div className="course-title-header-cie">
          <h2 className="section-header-cie">Course Title</h2>
          <div>
            <button onClick={handleSaveCourse} className="save-course-btn-cie">
              Save Course
            </button>
          </div>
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
          <button onClick={handleDeleteCourse} className="delete-course-btn-cie">
            Delete Course
          </button>
        </div>
      </div>

      {/* Student Access Groups Section */}
      <div className="access-groups-section-cie">
        <h2 className="section-header-cie">Student Access Groups</h2>
        <div className="groups-tags-container-cie">
          {groups.map((group) => (
            <span
              key={group._id}
              className={`group-tag-cie ${selectedGroups.includes(group._id) ? "selected" : ""}`}
              onClick={() => handleGroupClick(group._id)}
            >
              {group.name}
            </span>
          ))}
        </div>
      </div>

      {/* Module Section */}
      <div className="modules-section-cie">
        <div className="course-title-header-cie">
          <h2 className="section-header-cie">Modules</h2>
          
          <button onClick={handleAddModule} className="add-module-btn-cie">
            Add Module
          </button>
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
              <button onClick={() => setShowDeleteModuleConfirm(true)} 
                className="delete-course-btn-cie"
              >
                Delete Module
              </button>
              <button className="cancel-course-btn-cie" onClick={handleCancelInline}>
                Cancel
              </button>
            </div>

            {/* Lesson Title Section */}
            <div className="lesson-section-cie">
              <h2 className="section-header-cie">Lessons</h2>
              <div className="lessons-list-cie">
                {selectedModule.lessons?.map((lesson) => (
                  <div key={lesson._id} className="lesson-item-cie">
                    <div className="input-with-edit-cie">
                      <div className="input-with-edit-cie">
                        {lessonInEdit === lesson._id ? (
                          <>
                            <input
                              type="text"
                              value={editedLessonTitle}
                              onChange={(e) => setEditedLessonTitle(e.target.value)}
                              className="course-title-input-cie"
                            />
                            <button
                              className="cancel-module-btn-cie"
                              onClick={() => {
                                setLessonInEdit(null);
                                setEditedLessonTitle("");
                              }}
                            >
                              <span className="material-symbols-outlined">close</span>
                            </button>
                          </>
                        ) : (
                          <>
                            <div className="lesson-content-cie">
                              <h3 className="lesson-title-cie">{lesson.title}</h3>
                            </div>
                            <button
                              className="edit-btn-cie"
                              onClick={(e) => handleLessonEditClick(e, lesson)}
                            >
                              <span className="material-symbols-outlined">edit</span>
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
                <button onClick={handleAddLesson} className="add-lesson-item-btn-cie">
                  Add New Lesson
                </button>
              </div>
            </div>
          </div>
        ) : (
          // Module List View
          <div className="modules-list-cie">
            {course.modules.map((module) => (
              <div
                key={module._id}
                className="module-item-cie"
                onClick={() => handleModuleClick(module)}
              >
                <div className="input-with-edit-cie">
                  {moduleInEdit === module._id ? (
                    <>
                      {/* Editable input */}
                      <input
                        type="text"
                        value={editedModuleTitle}
                        onChange={(e) => setEditedModuleTitle(e.target.value)}
                        className="course-title-input-cie"
                        onClick={(e) => e.stopPropagation()} // prevent opening lessons while editing
                      />

                      {/* Cancel (X) button */}
                      <button
                        className="cancel-module-btn-cie"
                        onClick={(e) => {
                          e.stopPropagation();
                          setModuleInEdit(null);
                          setEditedModuleTitle("");
                        }}
                      >
                        <span className="material-symbols-outlined">close</span>
                      </button>
                    </>
                  ) : (
                    <div className="module-content-cie">
                      <h3 className="module-title-cie">{module.title}</h3>
                    </div>
                  )}

                  {/* Show pencil only if module is NOT being edited */}
                  {moduleInEdit !== module._id && (
                    <button
                      className="edit-btn-cie"
                      onClick={(e) => handleModuleEditClick(e, module)}
                      disabled={selectedModule?._id === module._id} // disable in lesson view
                    >
                      <span className="material-symbols-outlined">edit</span>
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
      <AddModule
        visible={showAddModule}
        courseId={id}
        onClose={() => setShowAddModule(false)}
        onSaved={() => {
          setShowAddModule(false);
          fetchCourse();           // refresh modules list after create
        }}
      />
    </div>
  );
}
