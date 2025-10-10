import React, { useEffect, useState, useRef } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import axios from "axios";
import "../css/courseInfoEdit.css";
import SuccessMessage from "./successMessage.js";
import AddModule from "./addModule";
import AddLesson from "./addLesson";
import UploadLessonInText from "./uploadLessonInText";
import UploadLessonInPDF from "./uploadLessonInPDF";
import Select, { components } from "react-select";
import Toast from "./toast.js";

const API_BASE = process.env.REACT_APP_API_BASE;

const IconBack = () => (
  <span className="material-symbols-outlined">arrow_back</span>
);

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
  const [courseTitleInEdit, setCourseTitleInEdit] = useState(false);
  const [originalCourseTitle, setOriginalCourseTitle] = useState("");

  // Track original data and changes
  const [originalCourse, setOriginalCourse] = useState(null);
  const [hasChanges, setHasChanges] = useState(false);

  const [successMsg, setSuccessMsg] = useState({ show: false, text: "" });
  const [errorMsg, setErrorMsg] = useState({ show: false, text: "" });
  const [showDeleteModuleConfirm, setShowDeleteModuleConfirm] = useState(false);
  const [pendingDeleteModules, setPendingDeleteModules] = useState([]);
  const [showAddModule, setShowAddModule] = useState(false);

  // --- queued lesson deletion like modules ---
  const [showDeleteLessonConfirm, setShowDeleteLessonConfirm] = useState(false);
  const [pendingDeleteLessons, setPendingDeleteLessons] = useState([]); // lesson ids to delete on Save
  const [selectedLessonForDeletion, setSelectedLessonForDeletion] = useState(null); // {lesson, moduleId}

  // local drafts created from AddModule popup
  const [draftModules, setDraftModules] = useState([]);

  // lesson popup + drafts-per-module
  const [showAddLesson, setShowAddLesson] = useState(false);
  // { [moduleId]: [{ _id, title, isDraft, file }] }
  const [draftLessonsByModule, setDraftLessonsByModule] = useState({});

  // remember original titles to support true "Cancel"
  const editOriginalTitleRef = useRef({});
  const lessonEditOriginalTitleRef = useRef({}); // per-lesson original titles
  const [showDeleteCourseConfirm, setShowDeleteCourseConfirm] = useState(false);
  const [showExitConfirm, setShowExitConfirm] = useState(false);
  const [selectedLessonForUpload, setSelectedLessonForUpload] = useState(null);
  const [showImageUploadModal, setShowImageUploadModal] = useState(false);
  const [showTextInput, setShowTextInput] = useState(false);
  const [textInputValue, setTextInputValue] = useState("");
  const [savedItems, setSavedItems] = useState([]);
  const [pdfPages, setPdfPages] = useState([]);

  useEffect(() => {
    if (id) {
      fetchCourse();
      fetchGroups();
    }
  }, [id]);

  // Handle back button click to navigate to media library
  const handleBackClick = () => {
    if (hasChanges) {
      setShowExitConfirm(true);
    } else {
      navigate("/media");
    }
  };

  const fetchCourse = async () => {
    try {
      const res = await axios.get(`${API_BASE}/api/course/${id}`);
      setCourse(res.data);
      setCourseTitle(res.data.title || "");
      setSelectedGroups((res.data.accessGroups || []).map((g) => g._id));

      // Save original data for comparison
      setOriginalCourse({
        title: res.data.title || "",
        accessGroups: (res.data.accessGroups || []).map((g) => g._id),
        modules: res.data.modules || [],
      });
      setHasChanges(false);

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
      // 0) Delete persisted lessons that were queued (do this before modules)
      for (const lessonId of pendingDeleteLessons) {
        const idStr = String(lessonId || "");
        const isObjectId = /^[a-f0-9]{24}$/i.test(idStr);
        if (isObjectId) {
          await axios.delete(`${API_BASE}/api/course/lessons/${lessonId}`);
        }
      }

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
      try {
        await axios.put(`${API_BASE}/api/course/${id}`, {
          title: courseTitle,
          accessGroups: selectedGroups,
        });
      } catch (e) {
        // If server says duplicate/invalid, revert the title immediately
        if (e?.response?.status === 400) {
          const revertTitle =
            originalCourse?.title ?? originalCourseTitle ?? course?.title ?? "";

          // Revert title in both display state and course object
          setCourseTitle(revertTitle);
          setCourse((prev) => (prev ? { ...prev, title: revertTitle } : prev));
          setCourseTitleInEdit(false);
          setShowCourseTitleDelete(false);
        }
        throw e;
      }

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
          // Merge all lessons (from module popup + AddLesson)
          const allDraftLessons = [
            ...(d.lessons || []),
            ...(draftLessonsByModule[d._id] || []),
          ];

          // Deduplicate by title (trimmed + lowercase)
          const uniqueLessons = allDraftLessons.filter(
            (l, idx, arr) =>
              l.title?.trim() &&
              arr.findIndex(
                (x) =>
                  x.title.trim().toLowerCase() === l.title.trim().toLowerCase()
              ) === idx
          );

          // Persist each unique lesson once
          for (const l of uniqueLessons) {
            await axios.post(
              `${API_BASE}/api/course/modules/${created._id}/lessons`,
              { title: l.title.trim() }
            );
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
      setPendingDeleteLessons([]); // NEW: clear queued lesson deletions
      lessonEditOriginalTitleRef.current = {};

      if (selectedModule?._id) {
        const refreshed = latestCourse.modules.find(
          (m) => m._id === selectedModule._id
        );
        setSelectedModule(refreshed || null);
      }

      // Reset changes tracking
      setHasChanges(false);

      setSuccessMsg({ show: true, text: "Course saved successfully!" });
    } catch (err) {
      console.error("Error saving course:", err?.response?.data || err);
      setErrorMsg({
        show: true,
        text: err?.response?.data?.message || "Failed to save course",
      });
    }
  };

  // Preview Course - auto-save before navigation
  const handlePreviewCourse = async () => {
    try {
      // If there are changes, save them first
      if (hasChanges) {
        console.log("Auto-saving changes before preview...");
        await handleSaveCourse();

        // Wait a moment for the save to complete and state to update
        setTimeout(() => {
          console.log("Navigate to preview course:", id);
          navigate(`/previewCourse?id=${id}`);
        }, 100);
      } else {
        // No changes, go directly to preview
        console.log("Navigate to preview course:", id);
        navigate(`/previewCourse?id=${id}`);
      }
    } catch (error) {
      console.error("Error saving before preview:", error);
      setErrorMsg({
        show: true,
        text: "Failed to save changes before preview. Please try again.",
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

    // DUPLICATE CHECK for both persisted + draft modules (client-side)
    const norm = newTitle.toLowerCase();
    const allModulesForCheck = [
      ...(course?.modules || []).filter(
        (m) => !pendingDeleteModules.includes(m._id)
      ),
      ...draftModules,
    ];
    const conflict = allModulesForCheck.find(
      (m) =>
        String(m._id) !== String(moduleId) &&
        String(m.title || "")
          .trim()
          .toLowerCase() === norm
    );
    if (conflict) {
      setErrorMsg({
        show: true,
        text: `A module with "${conflict.title}" already exists in this course.`,
      });
      // Revert to previous title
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
    const original = editOriginalTitleRef.current[moduleId];

    if (isDraft) {
      setDraftModules((prev) =>
        prev.map((m) => (m._id === moduleId ? { ...m, title: original } : m))
      );
    } else {
      // Also restore in the course state for persisted modules
      setCourse((prev) => ({
        ...prev,
        modules: (prev.modules || []).map((m) =>
          m._id === moduleId ? { ...m, title: original } : m
        ),
      }));
    }

    setModulesInEdit((prev) => {
      const next = { ...prev };
      delete next[moduleId];
      return next;
    });

    // Clean up the ref
    delete editOriginalTitleRef.current[moduleId];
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

    // Focus and set cursor to end of text
    setTimeout(() => {
      const inputs = document.querySelectorAll(
        ".course-title-input-cie:not([readonly])"
      );
      const targetInput = Array.from(inputs).find(
        (input) => input.value === lesson.title
      );
      if (targetInput) {
        targetInput.focus();
        targetInput.setSelectionRange(
          targetInput.value.length,
          targetInput.value.length
        );
      }
    }, 0);
  };

  // Commit edit (persisted or draft)
  const commitLessonTitle = (lessonId, isDraft) => {
    const newTitle = (lessonsInEdit[lessonId] || "").trim();
    if (!newTitle) {
      cancelLessonEdit(lessonId, isDraft);
      return;
    }

    // DUPLICATE CHECK within current module (client-side) for both persisted + draft
    const norm = newTitle.toLowerCase();
    const inModule = (selectedModule?.lessons || []).filter(
      (l) => !pendingDeleteLessons.includes(String(l._id))
    );
    const conflict = inModule.find(
      (l) =>
        String(l._id) !== String(lessonId) &&
        String(l.title || "")
          .trim()
          .toLowerCase() === norm
    );
    if (conflict) {
      setErrorMsg({
        show: true,
        text: `A lesson with "${conflict.title}" already exists in this module.`,
      });
      // Revert to previous lesson title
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
    setSelectedModule(null);
    setShowCourseTitleDelete(false);
    setCourseTitleInEdit(false);
  };

  // Course title editing functions
  const [showCourseTitleDelete, setShowCourseTitleDelete] = useState(false);

  const handleCourseTitleEditClick = (e) => {
    e.stopPropagation();
    setCourseTitleInEdit(true);
    setOriginalCourseTitle(courseTitle);
    setShowCourseTitleDelete(false);

    // Focus and set cursor to end of text
    setTimeout(() => {
      const input = document.querySelector(
        ".course-title-input-cie:not([readonly])"
      );
      if (input) {
        input.focus();
        input.setSelectionRange(input.value.length, input.value.length);
      }
    }, 0);
  };

  const handleCourseTitleAreaClick = () => {
    if (!courseTitleInEdit) {
      setShowCourseTitleDelete(true);
    }
  };

  const commitCourseTitleEdit = () => {
    const newTitle = courseTitle.trim();
    if (!newTitle) {
      cancelCourseTitleEdit();
      return;
    }
    setCourseTitleInEdit(false);
    setShowCourseTitleDelete(false);
  };

  const cancelCourseTitleEdit = () => {
    setCourseTitle(originalCourseTitle);
    setCourseTitleInEdit(false);
    setShowCourseTitleDelete(false);
  };

  // Function to check for changes
  const checkForChanges = () => {
    if (!originalCourse) return false;

    // Check course title changes
    const titleChanged = courseTitle !== originalCourse.title;

    // Check access groups changes
    const currentGroups = [...selectedGroups].sort();
    const originalGroups = [...originalCourse.accessGroups].sort();
    const groupsChanged =
      JSON.stringify(currentGroups) !== JSON.stringify(originalGroups);

    // Check for any inline edits
    const hasInlineEdits =
      Object.keys(modulesInEdit).length > 0 ||
      Object.keys(lessonsInEdit).length > 0;

    // Check for uploaded lesson content changes
    const hasUploadedContent = savedItems.length > 0 || pdfPages.length > 0;

    // Check for draft modules or lessons
    const hasDrafts =
      draftModules.length > 0 || Object.keys(draftLessonsByModule).length > 0;

    // Check for pending deletes
    const hasPendingModuleDeletes = pendingDeleteModules.length > 0;
    const hasPendingLessonDeletes = pendingDeleteLessons.length > 0;

    // Check if current modules have different titles than original
    const currentModules = course?.modules || [];
    const originalModules = originalCourse.modules || [];

    let moduleTitlesChanged = false;
    if (currentModules.length === originalModules.length) {
      for (let i = 0; i < currentModules.length; i++) {
        const currentModule = currentModules[i];
        const originalModule = originalModules.find(
          (m) => m._id === currentModule._id
        );
        if (originalModule && currentModule.title !== originalModule.title) {
          moduleTitlesChanged = true;
          break;
        }
      }
    } else {
      moduleTitlesChanged = true; // Different number of modules
    }

    // Check if current lessons have different titles than original
    let lessonTitlesChanged = false;
    for (const currentModule of currentModules) {
      const originalModule = originalModules.find(
        (m) => m._id === currentModule._id
      );
      if (originalModule) {
        const currentLessons = currentModule.lessons || [];
        const originalLessons = originalModule.lessons || [];

        if (currentLessons.length !== originalLessons.length) {
          lessonTitlesChanged = true;
          break;
        }

        for (const currentLesson of currentLessons) {
          const originalLesson = originalLessons.find(
            (l) => l._id === currentLesson._id
          );
          if (originalLesson && currentLesson.title !== originalLesson.title) {
            lessonTitlesChanged = true;
            break;
          }
        }
      }
      if (lessonTitlesChanged) break;
    }

    return (
      titleChanged ||
      groupsChanged ||
      hasInlineEdits ||
      hasDrafts ||
      hasPendingModuleDeletes ||
      hasPendingLessonDeletes ||
      moduleTitlesChanged ||
      lessonTitlesChanged ||
      hasUploadedContent
    );
  };
  const NoSingleValue = (props) => {
    return (
      <components.Placeholder {...props}>
        {props.selectProps.placeholder}
      </components.Placeholder>
    );
  };

  // Update hasChanges whenever relevant data changes
  React.useEffect(() => {
    setHasChanges(checkForChanges());
  }, [
    courseTitle,
    selectedGroups,
    modulesInEdit,
    lessonsInEdit,
    draftModules,
    draftLessonsByModule,
    pendingDeleteModules,
    pendingDeleteLessons, // NEW
    originalCourse,
    course,
    savedItems,
    pdfPages,
  ]);

  // Add beforeunload event listener to warn about unsaved changes
  React.useEffect(() => {
    const handleBeforeUnload = (e) => {
      if (hasChanges) {
        e.preventDefault();
        e.returnValue = "";
        return "";
      }
    };

    window.addEventListener("beforeunload", handleBeforeUnload);

    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
    };
  }, [hasChanges]);

  // Handle navigation interception
  const navigationConfirmedRef = useRef(false);
  const isNavigatingRef = useRef(false);

  React.useEffect(() => {
    // Intercept all navigation attempts
    const originalPushState = window.history.pushState;
    const originalReplaceState = window.history.replaceState;

    const interceptNavigation = (originalMethod, methodName) => {
      return function (...args) {
        if (
          hasChanges &&
          !navigationConfirmedRef.current &&
          !isNavigatingRef.current
        ) {
          isNavigatingRef.current = true;
          setShowExitConfirm(true);
          return;
        }

        navigationConfirmedRef.current = false;
        isNavigatingRef.current = false;
        return originalMethod.apply(this, args);
      };
    };

    window.history.pushState = interceptNavigation(
      originalPushState,
      "pushState"
    );
    window.history.replaceState = interceptNavigation(
      originalReplaceState,
      "replaceState"
    );

    // Also handle popstate for browser back/forward buttons
    const handlePopState = (event) => {
      if (
        hasChanges &&
        !navigationConfirmedRef.current &&
        !isNavigatingRef.current
      ) {
        isNavigatingRef.current = true;

        // Prevent the navigation by pushing the state back
        const currentState = { ...window.history.state, courseEdit: true };
        window.history.pushState(currentState, "", window.location.href);

        setShowExitConfirm(true);
      } else {
        navigationConfirmedRef.current = false;
        isNavigatingRef.current = false;
      }
    };

    window.addEventListener("popstate", handlePopState);

    return () => {
      // Restore original methods
      window.history.pushState = originalPushState;
      window.history.replaceState = originalReplaceState;
      window.removeEventListener("popstate", handlePopState);
    };
  }, [hasChanges]);

  // Persisted first, drafts at the end
  const allModules = [...(course?.modules || []), ...draftModules];

  if (!course) return <div>Loading course...</div>;

  return (
    <div
      className="dashboard-fsl"
      onClick={() => {
        if (!courseTitleInEdit) {
          setShowCourseTitleDelete(false);
        }
      }}
    >
      <div className="dashboard-header">
        <div style={{ display: "flex", alignItems: "center", gap: "20px" }}>
          <button className="back-button" onClick={handleBackClick}>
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

      <div className="course-edit-container-cie">
        <SuccessMessage
          show={successMsg.show}
          message={successMsg.text}
          onClose={() => setSuccessMsg({ show: false, text: "" })}
        />
        <Toast
          message={errorMsg.show ? errorMsg.text : ""}
          type="error"
          onClose={() => setErrorMsg({ show: false, text: "" })}
        />

        {/* Exit without Saving Confirmation */}
        {showExitConfirm && (
          <div className="confirm-overlay">
            <div className="confirm-modal">
              <h3 className="confirm-title">
                <span className="confirm-icon" aria-hidden>
                  <span className="material-symbols-outlined">warning</span>
                </span>
                Unsaved Changes
              </h3>
              <p>Are you sure you want to leave without saving?</p>
              <div className="confirm-buttons">
                <button
                  className="btn cancel-btn"
                  onClick={() => {
                    setShowExitConfirm(false);
                    isNavigatingRef.current = false;
                  }}
                >
                  Cancel
                </button>
                <button
                  className="btn confirm-btn"
                  onClick={() => {
                    setShowExitConfirm(false);
                    navigationConfirmedRef.current = true;
                    isNavigatingRef.current = false;

                    // Always navigate to media page for back button
                    navigate("/media");
                  }}
                >
                  Leave
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Confirm Module Deletion */}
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

        {/* Confirm Lesson Deletion (queued) */}
        {showDeleteLessonConfirm && (
          <div className="confirm-overlay">
            <div className="confirm-modal">
              <h3 className="confirm-title">
                <span className="confirm-icon" aria-hidden>
                  <span className="material-symbols-outlined">warning</span>
                </span>
                Confirm Lesson Deletion?
              </h3>
              <p>
                Are you sure you want to delete lesson{" "}
                <strong>{selectedLessonForDeletion?.lesson?.title}</strong> from
                this module?
              </p>
              <div className="confirm-buttons">
                <button
                  className="btn cancel-btn"
                  onClick={() => setShowDeleteLessonConfirm(false)}
                >
                  Cancel
                </button>
                <button
                  className="btn confirm-btn"
                  onClick={() => {
                    const target = selectedLessonForDeletion;
                    if (!target) return;

                    const { lesson, moduleId } = target;

                    const idStr = String(lesson._id || "");
                    const isObjectId = /^[a-f0-9]{24}$/i.test(idStr);

                    if (lesson.isDraft || !isObjectId) {
                      // Remove from draftModules
                      setDraftModules((prev) =>
                        prev.map((m) =>
                          m._id === moduleId
                            ? {
                                ...m,
                                lessons: (m.lessons || []).filter(
                                  (l) => l._id !== lesson._id
                                ),
                              }
                            : m
                        )
                      );
                      // Remove from draftLessonsByModule
                      setDraftLessonsByModule((prev) => {
                        const next = { ...prev };
                        if (next[moduleId]) {
                          next[moduleId] = next[moduleId].filter(
                            (l) => l._id !== lesson._id
                          );
                        }
                        return next;
                      });
                    } else {
                      // Persisted lesson — queue for deletion on Save
                      setPendingDeleteLessons((prev) => [
                        ...prev,
                        String(lesson._id),
                      ]);
                      // Remove from course.modules and selectedModule locally
                      setCourse((prevCourse) => ({
                        ...prevCourse,
                        modules: (prevCourse.modules || []).map((m) =>
                          m._id === moduleId
                            ? {
                                ...m,
                                lessons: (m.lessons || []).filter(
                                  (l) =>
                                    String(l._id) !== String(lesson._id)
                                ),
                              }
                            : m
                        ),
                      }));
                    }

                    // Update selectedModule visible list
                    setSelectedModule((prev) =>
                      prev
                        ? {
                            ...prev,
                            lessons: (prev.lessons || []).filter(
                              (l) =>
                                String(l._id) !== String(lesson._id)
                            ),
                          }
                        : prev
                    );

                    // If we were on the lesson detail screen, go back to the lessons list
                    setSelectedLessonForUpload(null);

                    setSelectedLessonForDeletion(null);
                    setShowDeleteLessonConfirm(false);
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
            <div style={{ display: "flex", gap: "10px" }}>
              <button
                onClick={handlePreviewCourse}
                className="preview-course-btn-cie"
              >
                Preview Course
              </button>
              <button
                onClick={handleSaveCourse}
                className={`save-course-btn-cie ${!hasChanges ? "disabled" : ""}`}
                disabled={!hasChanges}
              >
                Save Course
              </button>
            </div>
          </div>
          <div style={{ display: "flex", gap: "15px", alignItems: "center" }}>
            <div className="title-input-container-cie">
              <div
                className="input-with-edit-cie"
                onClick={handleCourseTitleAreaClick}
              >
                {courseTitleInEdit ? (
                  <>
                    <input
                      type="text"
                      value={courseTitle}
                      onChange={(e) => setCourseTitle(e.target.value)}
                      className="course-title-input-cie"
                      placeholder="Enter course title"
                      onBlur={commitCourseTitleEdit}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          commitCourseTitleEdit();
                        }
                        if (e.key === "Escape") {
                          e.preventDefault();
                          cancelCourseTitleEdit();
                        }
                      }}
                      onClick={(e) => e.stopPropagation()}
                      autoFocus
                    />
                    <button
                      className="cancel-module-btn-cie"
                      onClick={(e) => {
                        e.stopPropagation();
                        cancelCourseTitleEdit();
                      }}
                      onMouseDown={(e) => {
                        e.preventDefault();
                      }}
                    >
                      <span className="material-symbols-outlined">close</span>
                    </button>
                  </>
                ) : (
                  <>
                    <input
                      type="text"
                      value={courseTitle}
                      readOnly
                      className="course-title-input-cie"
                      placeholder="Enter course title"
                      onClick={(e) => {
                        e.stopPropagation();
                        setShowCourseTitleDelete(true);
                      }}
                    />
                    <button
                      className="edit-btn-cie"
                      onClick={handleCourseTitleEditClick}
                    >
                      <span className="material-symbols-outlined">edit</span>
                    </button>
                  </>
                )}
              </div>
            </div>
            {showCourseTitleDelete && !courseTitleInEdit && (
              <>
                <button
                  onClick={() => setShowDeleteCourseConfirm(true)}
                  className="delete-course-btn-cie"
                >
                  Delete Course
                </button>

                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setShowCourseTitleDelete(false);
                  }}
                  className="cancel-course-btn-cie"
                >
                  Cancel
                </button>
              </>
            )}
          </div>
        </div>
        {showDeleteCourseConfirm && (
          <div className="confirm-overlay">
            <div className="confirm-modal">
              <h3 className="confirm-title">
                <span className="confirm-icon" aria-hidden>
                  <span className="material-symbols-outlined">warning</span>
                </span>
                Confirm Course Deletion?
              </h3>
              <p>
                Are you sure you want to delete course{" "}
                <strong>{course?.title}</strong> and all its modules and
                lessons?
              </p>
              <div className="confirm-buttons">
                <button
                  className="btn cancel-btn"
                  onClick={() => setShowDeleteCourseConfirm(false)}
                >
                  Cancel
                </button>
                <button
                  className="btn confirm-btn"
                  onClick={async () => {
                    await handleDeleteCourse();
                    setShowDeleteCourseConfirm(false);
                  }}
                >
                  Delete
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Access Groups */}
        <div className="access-groups-section-cie">
          <h2 className="section-header-cie">Student Access Groups</h2>

          {/* Tags + Search Bar inline */}
          <div className="groups-tags-container-cie">
            {groups
              .filter((g) => selectedGroups.includes(g._id))
              .map((g) => (
                <div
                  key={g._id}
                  className="group-tag-cie selected"
                  onClick={() => handleGroupClick(g._id)} // deselect
                >
                  {g.name}
                </div>
              ))}

            {/* Search bar placed inline with tags */}
            <div className="group-search-cie">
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
                  SingleValue: (props) => (
                    <components.Placeholder {...props}>
                      {props.selectProps.placeholder}
                    </components.Placeholder>
                  ),
                }}
              />
            </div>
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
              <div
                style={{ display: "flex", gap: "15px", alignItems: "center" }}
              >
                <div className="title-input-container-cie">
                  <input
                    type="text"
                    value={selectedModule.title}
                    readOnly
                    className="course-title-input-cie"
                  />
                </div>

                <>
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
                </>
              </div>

              <div className="lesson-section-cie">
                <h2 className="section-header-cie">Lessons</h2>

                {selectedLessonForUpload ? (
                  // Lesson Detail View - show only selected lesson with buttons
                  <div className="lesson-detail-view-cie">
                    <div
                      style={{
                        display: "flex",
                        gap: "15px",
                        alignItems: "center",
                      }}
                    >
                      <div className="title-input-container-cie">
                        <input
                          type="text"
                          value={selectedLessonForUpload.lesson.title}
                          readOnly
                          className="course-title-input-cie"
                        />
                      </div>

                      {/* NEW: Delete Lesson triggers confirm + queued delete */}
                      <button
                        onClick={() => {
                          setSelectedLessonForDeletion({
                            lesson: selectedLessonForUpload.lesson,
                            moduleId: selectedLessonForUpload.moduleId,
                          });
                          setShowDeleteLessonConfirm(true);
                        }}
                        className="delete-course-btn-cie"
                      >
                        Delete Lesson
                      </button>
                      <button
                        className="cancel-course-btn-cie"
                        onClick={() => setSelectedLessonForUpload(null)}
                      >
                        Cancel
                      </button>
                    </div>

                    {/* Upload Lesson Section */}
                    <div className="upload-lesson-section">
                      <h3 className="upload-lesson-title">
                        Upload Content for{" "}
                        <span className="lesson-name">
                          {selectedLessonForUpload.lesson.title}
                        </span>
                      </h3>
                      <UploadLessonInText
                        onUploadImage={() => {
                          const imageCount =
                            savedItems.filter((item) => item.type === "image")
                              .length + 1;
                          const imageLabel = `Image ${imageCount}`;
                          setSavedItems((prev) => [
                            ...prev,
                            {
                              type: "image",
                              content: imageLabel,
                              imageUrl:
                                "https://plus.unsplash.com/premium_photo-1678727128629-72543d1c2268?q=80&w=3049&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
                            },
                          ]);
                        }}
                        onAddContext={() => {
                          setShowTextInput(true);
                        }}
                        showTextInput={showTextInput}
                        textValue={textInputValue}
                        onTextChange={setTextInputValue}
                        savedItems={savedItems}
                        onDeleteSavedItem={(index) => {
                          setSavedItems((prev) =>
                            prev.filter((_, i) => i !== index)
                          );
                        }}
                        onReorderSavedItems={(dragIndex, dropIndex) => {
                          setSavedItems((prev) => {
                            const newItems = [...prev];
                            const draggedItem = newItems[dragIndex];
                            newItems.splice(dragIndex, 1);
                            newItems.splice(dropIndex, 0, draggedItem);
                            return newItems;
                          });
                        }}
                        onTextSave={() => {
                          setSavedItems((prev) => [
                            ...prev,
                            { type: "text", content: textInputValue },
                          ]);
                          setShowTextInput(false);
                          setTextInputValue("");
                        }}
                        onTextCancel={() => {
                          setShowTextInput(false);
                          setTextInputValue("");
                        }}
                      />

                      {/* Upload PDF Section */}
                      <h3
                        className="upload-lesson-title"
                        style={{ marginTop: "40px" }}
                      >
                        Upload PDF for{" "}
                        <span className="lesson-name">
                          {selectedLessonForUpload.lesson.title}
                        </span>
                      </h3>
                      <UploadLessonInPDF
                        pdfPages={pdfPages}
                        onPageTitleChange={(pageId, newTitle) => {
                          setPdfPages((prev) =>
                            prev.map((page) =>
                              page.id === pageId
                                ? { ...page, title: newTitle }
                                : page
                            )
                          );
                        }}
                        onPageVisibilityChange={(pageId, isVisible) => {
                          setPdfPages((prev) =>
                            prev.map((page) =>
                              page.id === pageId ? { ...page, isVisible } : page
                            )
                          );
                        }}
                        onDeletePage={(pageId) => {
                          setPdfPages((prev) =>
                            prev.filter((page) => page.id !== pageId)
                          );
                        }}
                        onReorderPages={(dragIndex, dropIndex) => {
                          setPdfPages((prev) => {
                            const newPages = [...prev];
                            const draggedPage = newPages[dragIndex];
                            newPages.splice(dragIndex, 1);
                            newPages.splice(dropIndex, 0, draggedPage);
                            return newPages;
                          });
                        }}
                        onUploadPDF={() => {
                          // Simulate PDF upload by adding some sample pages
                          const newPages = [
                            {
                              id: "pdf-page-new-1",
                              title: "Page 1",
                              content: "Sample PDF content page 1",
                              imageUrl:
                                "https://plus.unsplash.com/premium_photo-1678727128629-72543d1c2268?q=80&w=3049&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
                              isVisible: true,
                            },
                            {
                              id: "pdf-page-new-2",
                              title: "Page 2",
                              content: "Sample PDF content page 2",
                              imageUrl:
                                "https://plus.unsplash.com/premium_photo-1678727128621-32b15259ee26?q=80&w=3049&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
                              isVisible: true,
                            },
                          ];
                          setPdfPages(newPages);
                        }}
                      />
                    </div>
                  </div>
                ) : (
                  // Lessons List View - show all lessons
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
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    cancelLessonEdit(
                                      lesson._id,
                                      lesson.isDraft
                                    );
                                  }}
                                  onMouseDown={(e) => {
                                    e.preventDefault();
                                  }}
                                >
                                  <span className="material-symbols-outlined">
                                    close
                                  </span>
                                </button>
                              </>
                            ) : (
                              <>
                                <div
                                  className="lesson-content-cie"
                                  onClick={() => {
                                    setSelectedLessonForUpload({
                                      lesson: lesson,
                                      moduleId: selectedModule._id,
                                    });
                                  }}
                                  style={{ cursor: "pointer" }}
                                >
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
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleLessonEditClick(e, lesson);
                                  }}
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
                )}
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
                            onMouseDown={(e) => {
                              e.preventDefault();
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
                              <span className="module-draft-badge">Draft</span>
                            )}
                          </h3>
                          <button
                            className="edit-btn-cie"
                            onClick={(e) => {
                              e.stopPropagation(); // <-- prevent module click

                              // Save original title before editing
                              editOriginalTitleRef.current = {
                                ...editOriginalTitleRef.current,
                                [module._id]: module.title,
                              };

                              setModulesInEdit((prev) => ({
                                ...prev,
                                [module._id]: module.title,
                              }));

                              // Focus and set cursor to end of text
                              setTimeout(() => {
                                const inputs = document.querySelectorAll(
                                  ".course-title-input-cie:not([readonly])"
                                );
                                const targetInput = Array.from(inputs).find(
                                  (input) => input.value === module.title
                                );
                                if (targetInput) {
                                  targetInput.focus();
                                  targetInput.setSelectionRange(
                                    targetInput.value.length,
                                    targetInput.value.length
                                  );
                                }
                              }, 0);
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
  );
}
