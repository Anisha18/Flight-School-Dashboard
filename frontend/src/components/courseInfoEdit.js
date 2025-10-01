import { useEffect, useState, useRef } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import axios from "axios";
import "../css/courseInfoEdit.css";
import SuccessMessage from "./successMessage.js";
import AddModule from "./addModule";
import AddLesson from "./addLesson";

const API_BASE = process.env.REACT_APP_API_BASE;

export default function CourseInfoEdit() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const id = searchParams.get("id"); // courseId

  const [course, setCourse] = useState(null);
  const [courseTitle, setCourseTitle] = useState("");
  const [groups, setGroups] = useState([]);
  const [selectedGroups, setSelectedGroups] = useState([]);
  const [selectedModule, setSelectedModule] = useState(null);

  // inline edit state
  const [modulesInEdit, setModulesInEdit] = useState({});
  const [lessonsInEdit, setLessonsInEdit] = useState({});

  const [successMsg, setSuccessMsg] = useState({ show: false, text: "" });
  const [showDeleteModuleConfirm, setShowDeleteModuleConfirm] = useState(false);
  const [pendingDeleteModules, setPendingDeleteModules] = useState([]);
  const [showAddModule, setShowAddModule] = useState(false);

  // local drafts created from AddModule popup
  const [draftModules, setDraftModules] = useState([]);

  // lesson popup + drafts-per-module
  const [showAddLesson, setShowAddLesson] = useState(false);
  // { [moduleId]: [{ _id, title, isDraft, file }] }
  const [draftLessonsByModule, setDraftLessonsByModule] = useState({});

  // remember original titles to support true "Cancel"
  const editOriginalTitleRef = useRef("");
  const lessonEditOriginalTitleRef = useRef({}); // per-lesson original titles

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
      setSelectedGroups((res.data.accessGroups || []).map((g) => g._id));
      return res.data;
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

  // --- Save Course ---
  const handleSaveCourse = async () => {
    try {
      // 1) Delete persisted modules that were queued
      for (const moduleId of pendingDeleteModules) {
        await axios.delete(`${API_BASE}/api/course/modules/${moduleId}`);
      }

      // Apply inline edits (module + lesson)
      let draftsEffective = draftModules;

      // 2) Apply inline edits locally
      // --- Modules ---
      const updatedDraftModules = draftModules.map((m) => ({
        ...m,
        title: modulesInEdit[m._id]?.trim() || m.title,
        lessons: (m.lessons || []).map((l) => ({
          ...l,
          title: lessonsInEdit[l._id]?.trim() || l.title,
        })),
      }));

      const updatedCourseModules = (course?.modules || []).map((m) => ({
        ...m,
        title: modulesInEdit[m._id]?.trim() || m.title,
        lessons: (m.lessons || []).map((l) => ({
          ...l,
          title: lessonsInEdit[l._id]?.trim() || l.title,
        })),
      }));

      const updatedDraftLessonsByModule = { ...draftLessonsByModule };
      updatedDraftModules.forEach((m) => {
        if (updatedDraftLessonsByModule[m._id]) {
          updatedDraftLessonsByModule[m._id] = updatedDraftLessonsByModule[
            m._id
          ].map((l) => ({
            ...l,
            title: lessonsInEdit[l._id]?.trim() || l.title,
          }));
        }
      });

      // 3) Persist updates for persisted modules
      for (const m of updatedCourseModules) {
        await axios.put(`${API_BASE}/api/course/module/${m._id}`, {
          title: m.title,
        });

        // Persist lessons (skip drafts / non-ObjectId ids)
        for (const l of m.lessons) {
          const idStr = String(l._id || "");
          const isObjectId = /^[a-f0-9]{24}$/i.test(idStr);
          if (l.isDraft || !isObjectId) continue;

          await axios.put(`${API_BASE}/api/course/lessons/${l._id}`, {
            title: l.title,
          });
        }
      }

      // 4) Update course metadata
      await axios.put(`${API_BASE}/api/course/${id}`, {
        title: courseTitle,
        accessGroups: selectedGroups,
      });

      // 5) Persist draft modules and their lessons
      for (const d of draftsEffective || draftModules) {
        await axios.post(`${API_BASE}/api/course/${id}/modules`, {
          title: d.title,
        });
        // Fetch to get new module id
        const { data: latest } = await axios.get(
          `${API_BASE}/api/course/${id}`
        );
        const created = (latest?.modules || []).find(
          (m) =>
            String(m.title).trim().toLowerCase() ===
            d.title.trim().toLowerCase()
        );
        if (created) {
          // optional first lesson from module popup
          if (d.lessons?.length) {
            const first = d.lessons[0];
            if (first?.title?.trim()) {
              await axios.post(
                `${API_BASE}/api/course/modules/${created._id}/lessons`,
                { title: first.title.trim() }
              );
            }
          }
          // extra draft lessons staged via AddLesson (keyed by draft module id)
          const extraDrafts = draftLessonsByModule[d._id] || [];
          for (const l of extraDrafts) {
            if (l.title?.trim()) {
              await axios.post(
                `${API_BASE}/api/course/modules/${created._id}/lessons`,
                { title: l.title.trim() }
              );
            }
          }
        }
      }

      // Persist draft lessons for existing (persisted) modules
      for (const [modId, drafts] of Object.entries(draftLessonsByModule)) {
        const belongsToDraftModule = (draftsEffective || draftModules).some(
          (m) => m._id === modId
        );
        if (belongsToDraftModule) continue; // handled above
        for (const l of drafts) {
          if (l.title?.trim()) {
            await axios.post(
              `${API_BASE}/api/course/modules/${modId}/lessons`,
              {
                title: l.title.trim(),
              }
            );
          }
        }
      }

      // 6) Refresh course & clear edit states
      const latestCourse = await fetchCourse();

      setDraftModules([]);
      setDraftLessonsByModule({});
      setModulesInEdit({});
      setLessonsInEdit({});
      setPendingDeleteModules([]);
      lessonEditOriginalTitleRef.current = {};

      if (selectedModule?._id) {
        const refreshed = latestCourse.modules.find(
          (m) => m._id === selectedModule._id
        );
        setSelectedModule(refreshed || null);
      }

      setSuccessMsg({ show: true, text: "Course saved successfully" });
    } catch (err) {
      console.error("Error saving course:", err?.response?.data || err);
      setSuccessMsg({
        show: true,
        text: err?.response?.data?.message || "Failed to save course",
      });
    }
  };

  const handleDeleteCourse = async () => {
    try {
      await axios.delete(`${API_BASE}/api/course/${id}`);
      navigate(-1);
    } catch (err) {
      console.error("Error deleting course:", err);
    }
  };

  const handleGroupClick = (groupId) => {
    if (selectedGroups.includes(groupId)) {
      setSelectedGroups(selectedGroups.filter((g) => g !== groupId));
    } else {
      setSelectedGroups([...selectedGroups, groupId]);
    }
  };

  // --- Module interactions ---
  const handleModuleClick = (module) => {
    // Merge in inline edits for this module
    const editedModule = {
      ...module,
      title: modulesInEdit[module._id] ?? module.title,
      lessons: (module.lessons || []).map((l) => ({
        ...l,
        title: lessonsInEdit[l._id] ?? l.title,
      })),
    };
    setSelectedModule(editedModule);
  };

  const handleAddModule = () => setShowAddModule(true);

  // Commit module title (inline edit) locally
  const commitModuleTitle = (moduleId, isDraft) => {
    const newTitle = (modulesInEdit[moduleId] || "").trim();
    if (!newTitle) {
      cancelModuleEdit(moduleId, isDraft);
      return;
    }

    if (isDraft) {
      setDraftModules((prev) =>
        prev.map((m) => (m._id === moduleId ? { ...m, title: newTitle } : m))
      );
    } else {
      // Persisted module – just update locally
      setCourse((prev) => ({
        ...prev,
        modules: (prev.modules || []).map((m) =>
          m._id === moduleId ? { ...m, title: newTitle } : m
        ),
      }));
    }

    // Remove from edit state
    setModulesInEdit((prev) => {
      const next = { ...prev };
      delete next[moduleId];
      return next;
    });
  };

  const cancelModuleEdit = (moduleId, isDraft) => {
    const original = isDraft
      ? draftModules.find((m) => m._id === moduleId)?.title
      : editOriginalTitleRef.current[moduleId] ||
        course?.modules.find((m) => m._id === moduleId)?.title;

    if (isDraft) {
      setDraftModules((prev) =>
        prev.map((m) => (m._id === moduleId ? { ...m, title: original } : m))
      );
    }

    setModulesInEdit((prev) => {
      const next = { ...prev };
      delete next[moduleId];
      return next;
    });
  };

  // --- Lesson interactions ---
  const handleAddLesson = () => {
    if (!selectedModule) return;
    setShowAddLesson(true);
  };

  const handleLessonEditClick = (e, lesson) => {
    e.stopPropagation();
    setLessonsInEdit((prev) => ({
      ...prev,
      [lesson._id]: lesson.title,
    }));
    lessonEditOriginalTitleRef.current = {
      ...lessonEditOriginalTitleRef.current,
      [lesson._id]: lesson.title,
    };
  };

  // Commit edit (persisted or draft)
  const commitLessonTitle = (lessonId, isDraft) => {
    const newTitle = (lessonsInEdit[lessonId] || "").trim();
    if (!newTitle) {
      cancelLessonEdit(lessonId, isDraft);
      return;
    }

    if (isDraft) {
      // Update draft modules & draft lessons map
      setDraftModules((prev) =>
        prev.map((m) => ({
          ...m,
          lessons: (m.lessons || []).map((l) =>
            l._id === lessonId ? { ...l, title: newTitle } : l
          ),
        }))
      );

      setDraftLessonsByModule((prev) => {
        const next = { ...prev };
        for (const k of Object.keys(next)) {
          next[k] = next[k].map((l) =>
            l._id === lessonId ? { ...l, title: newTitle } : l
          );
        }
        return next;
      });
    } else {
      // Persisted lesson – just update locally
      setCourse((prevCourse) => ({
        ...prevCourse,
        modules: (prevCourse.modules || []).map((m) => ({
          ...m,
          lessons: (m.lessons || []).map((l) =>
            l._id === lessonId ? { ...l, title: newTitle } : l
          ),
        })),
      }));
    }

    // Update selectedModule locally
    setSelectedModule((prev) =>
      prev
        ? {
            ...prev,
            lessons: (prev.lessons || []).map((l) =>
              l._id === lessonId ? { ...l, title: newTitle } : l
            ),
          }
        : prev
    );

    // Remove from edit state
    setLessonsInEdit((prev) => {
      const next = { ...prev };
      delete next[lessonId];
      return next;
    });
  };

  const cancelLessonEdit = (lessonId, isDraft) => {
    const original = lessonEditOriginalTitleRef.current[lessonId];
    if (!original) {
      setLessonsInEdit((prev) => {
        const next = { ...prev };
        delete next[lessonId];
        return next;
      });
      return;
    }

    if (isDraft) {
      setDraftModules((prev) =>
        prev.map((m) => ({
          ...m,
          lessons: (m.lessons || []).map((l) =>
            l._id === lessonId ? { ...l, title: original } : l
          ),
        }))
      );

      setDraftLessonsByModule((prev) => {
        const next = { ...prev };
        for (const k of Object.keys(next)) {
          next[k] = next[k].map((l) =>
            l._id === lessonId ? { ...l, title: original } : l
          );
        }
        return next;
      });
    }

    setSelectedModule((prev) =>
      prev
        ? {
            ...prev,
            lessons: (prev.lessons || []).map((l) =>
              l._id === lessonId ? { ...l, title: original } : l
            ),
          }
        : prev
    );

    setLessonsInEdit((prev) => {
      const next = { ...prev };
      delete next[lessonId];
      return next;
    });
  };

  const handleCancelInline = () => {
    setCourseTitle(course?.title || "");
    setSelectedModule(null);
    setSelectedGroups((course?.accessGroups || []).map((g) => g._id));
  };

  // Persisted first, drafts at the end
  const allModules = [...(course?.modules || []), ...draftModules];

  if (!course) return <div>Loading course...</div>;

  return (
    <div className="dashboard-fsl">
      <div className="dashboard-container-fsl">
        <div className="dashboard-header-fsl">
          <h3
            className="text-xl font-semibold"
            style={{
              fontFamily: "Montserrat, sans-serif",
              fontWeight: 700,
              fontSize: "24px",
              lineHeight: "26px",
              marginTop: "44px",
            }}
          >
            Flight School Library
          </h3>
        </div>

        {/* {component === "courseEdit" && <CourseInfoEdit />}
            {component === "courseCreate" && <NewCourseCreate />}
            {!component && (
              <div>
                <p style={{ marginTop: "20px", color: "#666" }}>
                  Select an option from Media Library to view content.
                </p>
              </div>
            )}
          </div> */}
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
                      if (selectedModule.isDraft) {
                        setDraftModules((prev) =>
                          prev.filter((m) => m._id !== selectedModule._id)
                        );
                        setDraftLessonsByModule((prev) => {
                          const next = { ...prev };
                          delete next[selectedModule._id];
                          return next;
                        });
                      } else {
                        setPendingDeleteModules((prev) => [
                          ...prev,
                          selectedModule._id,
                        ]);
                        setCourse((prev) => ({
                          ...prev,
                          modules: prev.modules.filter(
                            (m) => m._id !== selectedModule._id
                          ),
                        }));
                        setDraftLessonsByModule((prev) => {
                          const next = { ...prev };
                          delete next[selectedModule._id];
                          return next;
                        });
                      }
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

          {/* Course Title */}
          <div className="course-title-section-cie">
            <div className="course-title-header-cie">
              <h2 className="section-header-cie">Course Title</h2>
              <div>
                <button
                  onClick={handleSaveCourse}
                  className="save-course-btn-cie"
                >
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
              <button
                onClick={handleDeleteCourse}
                className="delete-course-btn-cie"
              >
                Delete Course
              </button>
            </div>
          </div>

          {/* Access Groups */}
          <div className="access-groups-section-cie">
            <h2 className="section-header-cie">Student Access Groups</h2>
            <div className="groups-tags-container-cie">
              {groups.map((group) => (
                <span
                  key={group._id}
                  className={`group-tag-cie ${
                    selectedGroups.includes(group._id) ? "selected" : ""
                  }`}
                  onClick={() => handleGroupClick(group._id)}
                >
                  {group.name}
                </span>
              ))}
            </div>
          </div>

          {/* Modules */}
          <div className="modules-section-cie">
            <div className="course-title-header-cie">
              <h2 className="section-header-cie">Modules</h2>
              <button onClick={handleAddModule} className="add-module-btn-cie">
                Add Module
              </button>
            </div>

            {selectedModule ? (
              <div className="module-detail-view-cie">
                <div className="title-input-container-cie">
                  <input
                    type="text"
                    value={selectedModule.title}
                    readOnly
                    className="course-title-input-cie"
                  />
                  <button
                    onClick={() => setShowDeleteModuleConfirm(true)}
                    className="delete-course-btn-cie"
                  >
                    Delete Module
                  </button>
                  <button
                    className="cancel-course-btn-cie"
                    onClick={handleCancelInline}
                  >
                    Cancel
                  </button>
                </div>

                <div className="lesson-section-cie">
                  <h2 className="section-header-cie">Lessons</h2>
                  <div className="lessons-list-cie">
                    {selectedModule.lessons?.map((lesson) => (
                      <div key={lesson._id} className="lesson-item-cie">
                        <div className="input-with-edit-cie">
                          <div className="input-with-edit-cie">
                            {lessonsInEdit[lesson._id] !== undefined ? (
                              <>
                                <input
                                  type="text"
                                  value={lessonsInEdit[lesson._id]}
                                  onChange={(e) =>
                                    setLessonsInEdit((prev) => ({
                                      ...prev,
                                      [lesson._id]: e.target.value,
                                    }))
                                  }
                                  className="course-title-input-cie"
                                  onBlur={() =>
                                    commitLessonTitle(
                                      lesson._id,
                                      lesson.isDraft
                                    )
                                  }
                                  onKeyDown={(e) => {
                                    if (e.key === "Enter") {
                                      e.preventDefault();
                                      commitLessonTitle(
                                        lesson._id,
                                        lesson.isDraft
                                      );
                                    }
                                    if (e.key === "Escape") {
                                      e.preventDefault();
                                      cancelLessonEdit(
                                        lesson._id,
                                        lesson.isDraft
                                      );
                                    }
                                  }}
                                />
                                <button
                                  className="cancel-module-btn-cie"
                                  onClick={() =>
                                    cancelLessonEdit(lesson._id, lesson.isDraft)
                                  }
                                >
                                  <span className="material-symbols-outlined">
                                    close
                                  </span>
                                </button>
                              </>
                            ) : (
                              <>
                                <div className="lesson-content-cie">
                                  <h3 className="lesson-title-cie">
                                    {lesson.title}
                                    {lesson.isDraft && (
                                      <span className="module-draft-badge">
                                        Draft
                                      </span>
                                    )}
                                  </h3>
                                </div>
                                <button
                                  className="edit-btn-cie"
                                  onClick={(e) =>
                                    handleLessonEditClick(e, lesson)
                                  }
                                >
                                  <span className="material-symbols-outlined">
                                    edit
                                  </span>
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                    <button
                      onClick={handleAddLesson}
                      className="add-lesson-item-btn-cie"
                    >
                      Add New Lesson
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="modules-list-cie">
                {allModules.map((module) => {
                  const isEditing = modulesInEdit[module._id] !== undefined;

                  return (
                    <div
                      key={module._id}
                      className="module-item-cie"
                      onClick={() => {
                        if (!isEditing) handleModuleClick(module);
                      }}
                    >
                      <div className="input-with-edit-cie">
                        {isEditing ? (
                          <>
                            <input
                              type="text"
                              value={modulesInEdit[module._id]}
                              onChange={(e) =>
                                setModulesInEdit((prev) => ({
                                  ...prev,
                                  [module._id]: e.target.value,
                                }))
                              }
                              className="course-title-input-cie"
                              onBlur={() =>
                                commitModuleTitle(module._id, module.isDraft)
                              }
                              onKeyDown={(e) => {
                                if (e.key === "Enter") {
                                  e.preventDefault();
                                  commitModuleTitle(module._id, module.isDraft);
                                }
                                if (e.key === "Escape") {
                                  e.preventDefault();
                                  cancelModuleEdit(module._id, module.isDraft);
                                }
                              }}
                              onClick={(e) => e.stopPropagation()} // <-- important
                            />
                            <button
                              className="cancel-module-btn-cie"
                              onClick={(e) => {
                                e.stopPropagation();
                                cancelModuleEdit(module._id, module.isDraft);
                              }}
                            >
                              <span className="material-symbols-outlined">
                                close
                              </span>
                            </button>
                          </>
                        ) : (
                          <div className="module-content-cie">
                            <h3 className="module-title-cie">
                              {module.title}
                              {module.isDraft && (
                                <span className="module-draft-badge">
                                  Draft
                                </span>
                              )}
                            </h3>
                            <button
                              className="edit-btn-cie"
                              onClick={(e) => {
                                e.stopPropagation(); // <-- prevent module click
                                setModulesInEdit((prev) => ({
                                  ...prev,
                                  [module._id]: module.title,
                                }));
                              }}
                              disabled={selectedModule?._id === module._id}
                            >
                              <span className="material-symbols-outlined">
                                edit
                              </span>
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <AddModule
            visible={showAddModule}
            courseId={id}
            onClose={() => setShowAddModule(false)}
            existingTitles={[
              ...draftModules.map((m) => m.title),
              ...(course?.modules || []).map((m) => m.title),
            ]}
            onAddDraft={({ title, lessonTitle, file }) => {
              const ts = Date.now();
              const draftId = `draft-${ts}`;
              const draft = {
                _id: draftId,
                isDraft: true,
                title,
                lessons: lessonTitle
                  ? [{ _id: `draftL-${ts}`, title: lessonTitle, isDraft: true }]
                  : [],
                file,
              };
              setDraftModules((prev) => [...prev, draft]);
              setShowAddModule(false);
              setSuccessMsg({ show: true, text: "Module added (draft)" });
            }}
          />

          {/* Lesson popup */}
          <AddLesson
            visible={showAddLesson}
            existingTitles={[
              ...(selectedModule?.lessons || []).map((l) => l.title),
              ...(draftLessonsByModule[selectedModule?._id] || []).map(
                (l) => l.title
              ),
            ]}
            onClose={() => setShowAddLesson(false)}
            onAddDraft={({ title, file }) => {
              if (!selectedModule) return;
              const draftId = `draftL-${Date.now()}-${Math.random()
                .toString(36)
                .slice(2, 7)}`;
              const newLesson = { _id: draftId, title, isDraft: true, file };

              // 1) Update draftLessonsByModule
              setDraftLessonsByModule((prev) => ({
                ...prev,
                [selectedModule._id]: [
                  ...(prev[selectedModule._id] || []),
                  newLesson,
                ],
              }));

              // 2) Update selectedModule
              setSelectedModule((prev) =>
                prev
                  ? { ...prev, lessons: [...(prev.lessons || []), newLesson] }
                  : prev
              );

              // 3) Update course.modules (only if this is a persisted module)
              if (!selectedModule.isDraft) {
                setCourse((prev) => ({
                  ...prev,
                  modules: prev.modules.map((m) =>
                    m._id === selectedModule._id
                      ? { ...m, lessons: [...(m.lessons || []), newLesson] }
                      : m
                  ),
                }));
              } else {
                // if it's a draft module, also update draftModules
                setDraftModules((prev) =>
                  prev.map((m) =>
                    m._id === selectedModule._id
                      ? { ...m, lessons: [...(m.lessons || []), newLesson] }
                      : m
                  )
                );
              }

              setShowAddLesson(false);
              setSuccessMsg({ show: true, text: "Lesson added (draft)" });
            }}
          />
        </div>
      </div>
    </div>
  );
}
