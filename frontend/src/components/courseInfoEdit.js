// src/components/courseInfoEdit.js
import React, { useEffect, useState, useRef } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import axios from "axios";
import "../css/courseInfoEdit.css";
import SuccessMessage from "./successMessage.js";
import AddModule from "./addModule";
import AddLesson from "./addLesson";
import Select, { components } from "react-select";
import Toast from "./toast.js";
import UploadLessonInText from "./uploadLessonInText";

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
  // lesson popup visibility (draft creation)
  const [showAddLesson, setShowAddLesson] = useState(false);


  // lesson deletion
  const [showDeleteLessonConfirm, setShowDeleteLessonConfirm] = useState(false);
  const [pendingDeleteLessons, setPendingDeleteLessons] = useState([]); // persisted lesson ids to delete on Save
  const [selectedLessonForDeletion, setSelectedLessonForDeletion] = useState(null); // {lesson, moduleId}

  // local drafts
  const [draftModules, setDraftModules] = useState([]); // [{_id,title,isDraft:true,lessons:[]}]
  // { [moduleId]: [{ _id, title, isDraft, file }] }
  const [draftLessonsByModule, setDraftLessonsByModule] = useState({});

  // remember originals
  const editOriginalTitleRef = useRef({});
  const lessonEditOriginalTitleRef = useRef({});

  const [showDeleteCourseConfirm, setShowDeleteCourseConfirm] = useState(false);
  const [showExitConfirm, setShowExitConfirm] = useState(false);

  // Lesson detail (for preview + upload area)
  const [selectedLessonForUpload, setSelectedLessonForUpload] = useState(null);

  // PPT page editing (local-only demo)
  const [pptPages, setPptPages] = useState([]);

  // Text area (when no media)
  const [showTextInput, setShowTextInput] = useState(false);
  const [textInputValue, setTextInputValue] = useState("");
  const [savedItems, setSavedItems] = useState([]);

  // ---------- Upload wiring (hidden input) ----------
  const hiddenFileInputRef = useRef(null);

  function inferKindFromName(name) {
    if (!name) return null;
    var ext = String(name).split(".").pop().toLowerCase();
    if (ext === "pdf") return "pdf";
    if (ext === "mp4") return "mp4";
    if (ext === "ppt" || ext === "pptx") return ext;
    return null;
  }

  // Step 1: upload binary -> /api/media/upload  (FormData key: 'file')
  async function uploadToServer(file) {
    var fd = new FormData();
    fd.append("file", file);
    var res = await fetch(API_BASE + "/api/media/upload", {
      method: "POST",
      body: fd,
    });
    if (!res.ok) {
      var err = {};
      try { err = await res.json(); } catch (_e) {}
      throw new Error((err && err.message) ? err.message : "Upload failed");
    }
    var data = await res.json();
    return (data && data.file) ? data.file : null; // { fileName, fileUrl, mime, size, title, uploadedAt, objectKey? }
  }

  // Step 2: attach returned file meta to an existing lesson
  async function attachFileToLesson(lessonId, fileMeta) {
    var fileName = (fileMeta && fileMeta.fileName) ? fileMeta.fileName : "";
    var res = await fetch(API_BASE + "/api/course/lessons/" + lessonId, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        file: fileMeta,
        kind: inferKindFromName(fileName),
      }),
    });
    if (!res.ok) {
      var err = {};
      try { err = await res.json(); } catch (_e) {}
      throw new Error((err && err.message) ? err.message : "Failed to update lesson");
    }
    return res.json(); // optional { message, lesson }
  }

  function handlePickFileForCurrentLesson() {
    var sel = selectedLessonForUpload && selectedLessonForUpload.lesson;
    var idStr = String((sel && sel._id) || "");
    var isObjectId = /^[a-f0-9]{24}$/i.test(idStr);
    if (!isObjectId) {
      setErrorMsg({ show: true, text: "Save this lesson first before uploading media." });
      return;
    }
    if (hiddenFileInputRef.current) hiddenFileInputRef.current.click();
  }

  async function handleHiddenFileChange(e) {
    var file = e.target && e.target.files && e.target.files[0];
    if (!file) return;
    try {
      var fileMeta = await uploadToServer(file);
      var lessonId = selectedLessonForUpload && selectedLessonForUpload.lesson && selectedLessonForUpload.lesson._id;
      await attachFileToLesson(lessonId, fileMeta);

      // refresh & reselect same module/lesson so your preview updates
      var latest = await fetchCourse();
      if (selectedModule && selectedModule._id) {
        var refreshedModule = (latest.modules || []).find(function (m) { return m._id === selectedModule._id; });
        setSelectedModule(refreshedModule || null);
        if (refreshedModule) {
          var refreshedLesson = (refreshedModule.lessons || []).find(function (l) { return String(l._id) === String(lessonId); });
          if (refreshedLesson) {
            setSelectedLessonForUpload({ lesson: refreshedLesson, moduleId: refreshedModule._id });
          }
        }
      }
      setSuccessMsg({ show: true, text: "Media uploaded successfully." });
    } catch (err) {
      console.error(err);
      setErrorMsg({ show: true, text: (err && err.message) ? err.message : "Upload failed. Please try again." });
    } finally {
      if (hiddenFileInputRef.current) hiddenFileInputRef.current.value = "";
    }
  }

  // ---------- effects ----------
  useEffect(() => {
    if (id) {
      fetchCourse();
      fetchGroups();
    }
  }, [id]);

  const handleBackClick = () => {
    if (hasChanges) {
      setShowExitConfirm(true);
    } else {
      navigate("/media");
    }
  };

  const fetchCourse = async () => {
    try {
      const res = await axios.get(API_BASE + "/api/course/" + id);
      setCourse(res.data);
      setCourseTitle(res.data.title || "");
      setSelectedGroups((res.data.accessGroups || []).map(function (g) { return g._id; }));

      setOriginalCourse({
        title: res.data.title || "",
        accessGroups: (res.data.accessGroups || []).map(function (g) { return g._id; }),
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
      const res = await axios.get(API_BASE + "/api/groups");
      setGroups(res.data || []);
    } catch (err) {
      console.error("Error fetching groups:", err);
    }
  };

      // ---------- SAVE COURSE persists everything (including files) ----------
    const handleSaveCourse = async () => {
      try {
        // 0) Delete queued lessons (persisted only)
        for (const lessonId of pendingDeleteLessons) {
          const idStr = String(lessonId || "");
          const isObjectId = /^[a-f0-9]{24}$/i.test(idStr);
          if (isObjectId) {
            await axios.delete(`${API_BASE}/api/course/lessons/${lessonId}`);
          }
        }

        // 1) Delete queued modules (persisted only)
        for (const moduleId of pendingDeleteModules) {
          await axios.delete(`${API_BASE}/api/course/modules/${moduleId}`);
        }

        // 2) Apply inline edits to persisted modules/lessons (title only)
        const updatedCourseModules = (course?.modules || []).map((m) => ({
          ...m,
          title: modulesInEdit[m._id]?.trim() || m.title,
          lessons: (m.lessons || []).map((l) => ({
            ...l,
            title: lessonsInEdit[l._id]?.trim() || l.title,
          })),
        }));

        for (const m of updatedCourseModules) {
          await axios.put(`${API_BASE}/api/course/module/${m._id}`, { title: m.title });
          for (const l of m.lessons) {
            const idStr = String(l._id || "");
            if (!/^[a-f0-9]{24}$/i.test(idStr)) continue; // drafts skipped here
            await axios.put(`${API_BASE}/api/course/lessons/${l._id}`, { title: l.title });
          }
        }

        // 3) Update course metadata (title + access groups)
        try {
          await axios.put(`${API_BASE}/api/course/${id}`, {
            title: courseTitle,
            accessGroups: selectedGroups,
          });
        } catch (e) {
          if (e?.response?.status === 400) {
            const revertTitle =
              originalCourse?.title ?? originalCourseTitle ?? course?.title ?? "";
            setCourseTitle(revertTitle);
            setCourse((prev) => (prev ? { ...prev, title: revertTitle } : prev));
            setCourseTitleInEdit(false);
            setShowCourseTitleDelete(false);
          }
          throw e;
        }

        // Helper: upload file if present and return meta (or null)
        const uploadIfAny = async (maybeFile) => {
          if (!maybeFile) return null;
          return await uploadToServer(maybeFile); // returns { fileName, fileUrl, mime, size, ... }
        };

        // 4) Persist draft modules (create), then persist their lessons WITH FILES
        for (const d of draftModules) {
          // Create module
          await axios.post(`${API_BASE}/api/course/${id}/modules`, { title: d.title });

          // Refetch to get created module id
          const latest = (await axios.get(`${API_BASE}/api/course/${id}`)).data;
          const created = (latest?.modules || []).find(
            (m) => m.title.trim().toLowerCase() === d.title.trim().toLowerCase()
          );
          if (!created) continue;

          // Merge lessons from the module popup (d.lessons) + draftLessonsByModule[d._id]
          const allDraftLessons = [
            ...(d.lessons || []),
            ...(draftLessonsByModule[d._id] || []),
          ];

          // Deduplicate by title (first one wins, keeps its file)
          const seen = new Set();
          const uniqueLessons = [];
          for (const l of allDraftLessons) {
            const key = String(l.title || "").trim().toLowerCase();
            if (!key || seen.has(key)) continue;
            seen.add(key);
            uniqueLessons.push(l);
          }

          // Create each lesson (upload file if provided)
          for (const l of uniqueLessons) {
            const fileMeta = await uploadIfAny(l.file);
            await axios.post(
              `${API_BASE}/api/course/modules/${created._id}/lessons`,
              fileMeta ? { title: l.title.trim(), file: fileMeta } : { title: l.title.trim() }
            );
          }
        }

        // 5) Persist draft lessons for EXISTING (persisted) modules — WITH FILES
        for (const [modId, drafts] of Object.entries(draftLessonsByModule)) {
          const belongsToDraftModule = draftModules.some((m) => m._id === modId);
          if (belongsToDraftModule) continue; // already handled above after module creation

          for (const l of drafts) {
            const title = l.title?.trim();
            if (!title) continue;
            const fileMeta = await uploadIfAny(l.file);
            await axios.post(
              `${API_BASE}/api/course/modules/${modId}/lessons`,
              fileMeta ? { title, file: fileMeta } : { title }
            );
          }
        }

        // 6) Refresh & clear draft/edit state
        const latestCourse = await fetchCourse();
        setDraftModules([]);
        setDraftLessonsByModule({});
        setModulesInEdit({});
        setLessonsInEdit({});
        setPendingDeleteModules([]);
        setPendingDeleteLessons([]);
        lessonEditOriginalTitleRef.current = {};
        if (selectedModule?._id) {
          const refreshed = latestCourse.modules.find((m) => m._id === selectedModule._id);
          setSelectedModule(refreshed || null);
        }
        setHasChanges(false);
        setSuccessMsg({ show: true, text: "Course saved successfully!" });
      } catch (err) {
        console.error("Save failed:", err?.response?.data || err);
        setErrorMsg({
          show: true,
          text: err?.response?.data?.message || "Failed to save course",
        });
      }
    };


  const handleDeleteCourse = async () => {
    try {
      await axios.delete(API_BASE + "/api/course/" + id);
      navigate(-1);
    } catch (err) {
      console.error("Error deleting course:", err);
    }
  };

  const handleGroupClick = (groupId) => {
    if (selectedGroups.indexOf(groupId) >= 0) {
      setSelectedGroups(selectedGroups.filter(function (g) { return g !== groupId; }));
    } else {
      setSelectedGroups(selectedGroups.concat([groupId]));
    }
  };

  // ---------- Module interactions ----------
  const handleModuleClick = (module) => {
    const editedModule = {
      ...module,
      title: (modulesInEdit[module._id] !== undefined) ? modulesInEdit[module._id] : module.title,
      lessons: (module.lessons || []).map(function (l) {
        return { ...l, title: (lessonsInEdit[l._id] !== undefined) ? lessonsInEdit[l._id] : l.title };
      }),
    };
    setSelectedModule(editedModule);
    setSelectedLessonForUpload(null);
  };

  const handleAddModule = () => setShowAddModule(true);

  const commitModuleTitle = (moduleId, isDraft) => {
    const newTitle = String(modulesInEdit[moduleId] || "").trim();
    if (!newTitle) {
      cancelModuleEdit(moduleId, isDraft);
      return;
    }
    // client duplicate check across persisted + draft (excluding queued deletes)
    const norm = newTitle.toLowerCase();
    const persisted = (course && course.modules ? course.modules : []).filter(function (m) {
      return pendingDeleteModules.indexOf(m._id) === -1;
    });
    const allModulesForCheck = persisted.concat(draftModules);
    const conflict = allModulesForCheck.find(function (m) {
      return String(m._id) !== String(moduleId) &&
             String(m.title || "").trim().toLowerCase() === norm;
    });
    if (conflict) {
      setErrorMsg({ show: true, text: 'A module with "' + conflict.title + '" already exists in this course.' });
      cancelModuleEdit(moduleId, isDraft);
      return;
    }
    if (isDraft) {
      setDraftModules(function (prev) {
        return prev.map(function (m) { return m._id === moduleId ? { ...m, title: newTitle } : m; });
      });
    } else {
      setCourse(function (prev) {
        return { ...prev, modules: (prev.modules || []).map(function (m) { return m._id === moduleId ? { ...m, title: newTitle } : m; }) };
      });
    }
    setModulesInEdit(function (prev) {
      const next = { ...prev };
      delete next[moduleId];
      return next;
    });
  };

  const cancelModuleEdit = (moduleId, isDraft) => {
    const original = editOriginalTitleRef.current[moduleId];
    if (isDraft) {
      setDraftModules(function (prev) {
        return prev.map(function (m) { return m._id === moduleId ? { ...m, title: original } : m; });
      });
    } else {
      setCourse(function (prev) {
        return { ...prev, modules: (prev.modules || []).map(function (m) { return m._id === moduleId ? { ...m, title: original } : m; }) };
      });
    }
    setModulesInEdit(function (prev) {
      const next = { ...prev };
      delete next[moduleId];
      return next;
    });
    delete editOriginalTitleRef.current[moduleId];
  };

  // ---------- Lesson interactions ----------
  const handleAddLesson = () => {
    if (!selectedModule) return;
    setShowAddLesson(true);
  };

  const handleLessonEditClick = (e, lesson) => {
    e.stopPropagation();
    setLessonsInEdit(function (prev) { return { ...prev, [lesson._id]: lesson.title }; });
    lessonEditOriginalTitleRef.current = { ...lessonEditOriginalTitleRef.current, [lesson._id]: lesson.title };
    setTimeout(function () {
      const inputs = document.querySelectorAll(".course-title-input-cie:not([readonly])");
      const targetInput = Array.prototype.slice.call(inputs).find(function (input) { return input.value === lesson.title; });
      if (targetInput) {
        targetInput.focus();
        targetInput.setSelectionRange(targetInput.value.length, targetInput.value.length);
      }
    }, 0);
  };

  const commitLessonTitle = (lessonId, isDraft) => {
    const newTitle = String(lessonsInEdit[lessonId] || "").trim();
    if (!newTitle) {
      cancelLessonEdit(lessonId, isDraft);
      return;
    }
    // duplicate within current module (excluding queued deletes)
    const norm = newTitle.toLowerCase();
    const inModule = (selectedModule && selectedModule.lessons ? selectedModule.lessons : []).filter(function (l) {
      return pendingDeleteLessons.indexOf(String(l._id)) === -1;
    });
    const conflict = inModule.find(function (l) {
      return String(l._id) !== String(lessonId) &&
             String(l.title || "").trim().toLowerCase() === norm;
    });
    if (conflict) {
      setErrorMsg({ show: true, text: 'A lesson with "' + conflict.title + '" already exists in this module.' });
      cancelLessonEdit(lessonId, isDraft);
      return;
    }

    if (isDraft) {
      setDraftModules(function (prev) {
        return prev.map(function (m) {
          return { ...m, lessons: (m.lessons || []).map(function (l) { return l._id === lessonId ? { ...l, title: newTitle } : l; }) };
        });
      });
      setDraftLessonsByModule(function (prev) {
        const next = { ...prev };
        Object.keys(next).forEach(function (k) {
          next[k] = next[k].map(function (l) { return l._id === lessonId ? { ...l, title: newTitle } : l; });
        });
        return next;
      });
    } else {
      setCourse(function (prevCourse) {
        return {
          ...prevCourse,
          modules: (prevCourse.modules || []).map(function (m) {
            return { ...m, lessons: (m.lessons || []).map(function (l) { return l._id === lessonId ? { ...l, title: newTitle } : l; }) };
          }),
        };
      });
    }

    setSelectedModule(function (prev) {
      return prev ? {
        ...prev,
        lessons: (prev.lessons || []).map(function (l) { return l._id === lessonId ? { ...l, title: newTitle } : l; }),
      } : prev;
    });
    setLessonsInEdit(function (prev) {
      const next = { ...prev };
      delete next[lessonId];
      return next;
    });
  };

  const cancelLessonEdit = (lessonId, isDraft) => {
    const original = lessonEditOriginalTitleRef.current[lessonId];
    if (!original) {
      setLessonsInEdit(function (prev) {
        const next = { ...prev };
        delete next[lessonId];
        return next;
      });
      return;
    }
    if (isDraft) {
      setDraftModules(function (prev) {
        return prev.map(function (m) {
          return { ...m, lessons: (m.lessons || []).map(function (l) { return l._id === lessonId ? { ...l, title: original } : l; }) };
        });
      });
      setDraftLessonsByModule(function (prev) {
        const next = { ...prev };
        Object.keys(next).forEach(function (k) {
          next[k] = next[k].map(function (l) { return l._id === lessonId ? { ...l, title: original } : l; });
        });
        return next;
      });
    }
    setSelectedModule(function (prev) {
      return prev ? {
        ...prev,
        lessons: (prev.lessons || []).map(function (l) { return l._id === lessonId ? { ...l, title: original } : l; }),
      } : prev;
    });
    setLessonsInEdit(function (prev) {
      const next = { ...prev };
      delete next[lessonId];
      return next;
    });
  };

  const handleCancelInline = () => {
    setSelectedModule(null);
    setShowCourseTitleDelete(false);
    setCourseTitleInEdit(false);
    setSelectedLessonForUpload(null);
  };

  // ---------- Course title editing ----------
  const [showCourseTitleDelete, setShowCourseTitleDelete] = useState(false);

  const handleCourseTitleEditClick = (e) => {
    e.stopPropagation();
    setCourseTitleInEdit(true);
    setOriginalCourseTitle(courseTitle);
    setShowCourseTitleDelete(false);
    setTimeout(function () {
      const input = document.querySelector(".course-title-input-cie:not([readonly])");
      if (input) {
        input.focus();
        input.setSelectionRange(input.value.length, input.value.length);
      }
    }, 0);
  };

  const handleCourseTitleAreaClick = () => {
    if (!courseTitleInEdit) setShowCourseTitleDelete(true);
  };

  const commitCourseTitleEdit = () => {
    const newTitle = String(courseTitle || "").trim();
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

  // ---------- change detector ----------
  const checkForChanges = () => {
    if (!originalCourse) return false;

    const titleChanged = courseTitle !== originalCourse.title;

    const currentGroups = [].concat(selectedGroups).sort();
    const originalGroups = [].concat(originalCourse.accessGroups || []).sort();
    const groupsChanged = JSON.stringify(currentGroups) !== JSON.stringify(originalGroups);

    const hasInlineEdits =
      Object.keys(modulesInEdit).length > 0 ||
      Object.keys(lessonsInEdit).length > 0;

    const hasDrafts =
      draftModules.length > 0 || Object.keys(draftLessonsByModule).length > 0;

    const hasPendingModuleDeletes = pendingDeleteModules.length > 0;
    const hasPendingLessonDeletes = pendingDeleteLessons.length > 0;

    const currentModules = (course && course.modules) ? course.modules : [];
    const originalModules = originalCourse.modules || [];

    let moduleTitlesChanged = false;
    if (currentModules.length === originalModules.length) {
      for (let i = 0; i < currentModules.length; i++) {
        const currentModule = currentModules[i];
        const originalModule = originalModules.find(function (m) { return m._id === currentModule._id; });
        if (originalModule && currentModule.title !== originalModule.title) {
          moduleTitlesChanged = true;
          break;
        }
      }
    } else {
      moduleTitlesChanged = true;
    }

    let lessonTitlesChanged = false;
    for (let i = 0; i < currentModules.length; i++) {
      const currentModule = currentModules[i];
      const originalModule = originalModules.find(function (m) { return m._id === currentModule._id; });
      if (originalModule) {
        const currentLessons = currentModule.lessons || [];
        const originalLessons = originalModule.lessons || [];
        if (currentLessons.length !== originalLessons.length) {
          lessonTitlesChanged = true; break;
        }
        for (let j = 0; j < currentLessons.length; j++) {
          const currentLesson = currentLessons[j];
          const originalLesson = originalLessons.find(function (l) { return l._id === currentLesson._id; });
          if (originalLesson && currentLesson.title !== originalLesson.title) {
            lessonTitlesChanged = true; break;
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
      lessonTitlesChanged
    );
  };

  const NoSingleValue = (props) => (
    <components.Placeholder {...props}>
      {props.selectProps.placeholder}
    </components.Placeholder>
  );

  useEffect(() => {
    setHasChanges(checkForChanges());
  }, [
    courseTitle,
    selectedGroups,
    modulesInEdit,
    lessonsInEdit,
    draftModules,
    draftLessonsByModule,
    pendingDeleteModules,
    pendingDeleteLessons,
    originalCourse,
    course,
  ]);

  // beforeunload guard
  useEffect(() => {
    const handleBeforeUnload = (e) => {
      if (hasChanges) {
        e.preventDefault();
        e.returnValue = "";
        return "";
      }
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [hasChanges]);

  // nav interception
  const navigationConfirmedRef = useRef(false);
  const isNavigatingRef = useRef(false);
  useEffect(() => {
    const originalPushState = window.history.pushState;
    const originalReplaceState = window.history.replaceState;

    const interceptNavigation = function (originalMethod) {
      return function () {
        if (hasChanges && !navigationConfirmedRef.current && !isNavigatingRef.current) {
          isNavigatingRef.current = true;
          setShowExitConfirm(true);
          return;
        }
        navigationConfirmedRef.current = false;
        isNavigatingRef.current = false;
        return originalMethod.apply(this, arguments);
      };
    };

    window.history.pushState = interceptNavigation(originalPushState);
    window.history.replaceState = interceptNavigation(originalReplaceState);

    const handlePopState = () => {
      if (hasChanges && !navigationConfirmedRef.current && !isNavigatingRef.current) {
        isNavigatingRef.current = true;
        const currentState = { ...(window.history.state || {}), courseEdit: true };
        window.history.pushState(currentState, "", window.location.href);
        setShowExitConfirm(true);
      } else {
        navigationConfirmedRef.current = false;
        isNavigatingRef.current = false;
      }
    };

    window.addEventListener("popstate", handlePopState);
    return () => {
      window.history.pushState = originalPushState;
      window.history.replaceState = originalReplaceState;
      window.removeEventListener("popstate", handlePopState);
    };
  }, [hasChanges]);

  // Persisted first, drafts at the end
  const allModules = [].concat(course && course.modules ? course.modules : [], draftModules);

  // ---------- Inline Media Renderer (stream endpoint) ----------
  const renderLessonMedia = (lesson) => {
    const src = API_BASE + "/api/media/lesson/" + lesson._id + "/stream";
    const kind = lesson && lesson.media ? lesson.media.kind : undefined; // "pdf" | "mp4" | "ppt" | "pptx" | undefined

    if (!(lesson && lesson.media && lesson.media.objectKey)) {
      return (
        <div className="media-placeholder">
          <em>No media uploaded for this lesson.</em>
        </div>
      );
    }

    if (kind === "pdf") {
      return (
        <div className="media-pdf-wrap">
          <iframe
            title={String(lesson.title || "") + " PDF"}
            src={src}
            style={{ width: "100%", height: "70vh", border: "none" }}
          />
        </div>
      );
    }

    if (kind === "mp4") {
      return (
        <div className="media-video-wrap">
          <video
            style={{ width: "100%", maxHeight: "70vh" }}
            src={src}
            controls
            preload="metadata"
          />
        </div>
      );
    }

    if (kind === "ppt" || kind === "pptx") {
      if ((!pptPages || pptPages.length === 0) && lesson && lesson.media && Array.isArray(lesson.media.pages)) {
        setPptPages(
          lesson.media.pages.map(function (p, i) {
            return {
              id: p.id || ("slide-" + (i + 1)),
              title: (p.title !== undefined && p.title !== null) ? p.title : ("Slide " + (i + 1)),
              visible: (p.visible === false) ? false : true,
            };
          })
        );
      }
      const updateTitle = function (pid, val) {
        setPptPages(function (prev) { return prev.map(function (p) { return p.id === pid ? { ...p, title: val } : p; }); });
      };
      const toggleVisible = function (pid) {
        setPptPages(function (prev) { return prev.map(function (p) { return p.id === pid ? { ...p, visible: !p.visible } : p; }); });
      };
      const handleSavePages = async function () {
        setSuccessMsg({ show: true, text: "Slides updated (local demo only)" });
      };

      return (
        <div className="ppt-editor-wrap">
          <div className="ppt-editor-header">
            <h4 style={{ margin: 0 }}>Slides</h4>
            <button className="btn" onClick={handleSavePages}>
              Save (Demo)
            </button>
          </div>

          <div className="ppt-slides-list">
            {(pptPages || []).map(function (pg, idx) {
              return (
                <div key={pg.id} className="ppt-slide-row">
                  <div className="ppt-slide-index">{idx + 1}</div>
                  <input
                    className="ppt-slide-title"
                    value={pg.title}
                    onChange={function (e) { updateTitle(pg.id, e.target.value); }}
                    placeholder={"Slide " + (idx + 1)}
                  />
                  <label className="ppt-slide-visible">
                    <input
                      type="checkbox"
                      checked={pg.visible}
                      onChange={function () { toggleVisible(pg.id); }}
                    />
                    Visible
                  </label>
                </div>
              );
            })}
            {(!pptPages || pptPages.length === 0) && (
              <div className="media-placeholder">
                <em>No slides indexed for this PPT yet.</em>
              </div>
            )}
          </div>

          <div className="ppt-note">
            <small>
              PPT/PPTX cannot be previewed inline without a converter. (UI only for now)
            </small>
          </div>
        </div>
      );
    }

    return (
      <div className="media-unknown">
        <em>Unsupported media type: {(lesson && lesson.media && lesson.media.mime) ? lesson.media.mime : "unknown"}</em>
      </div>
    );
  };

  if (!course) return <div>Loading course...</div>;

  return (
    <div
      className="dashboard-fsl"
      onClick={function () { if (!courseTitleInEdit) setShowCourseTitleDelete(false); }}
    >
      <div className="dashboard-header">
        <div style={{ display: "flex", alignItems: "center", gap: "20px" }}>
          <button className="back-button" onClick={handleBackClick}>
            <IconBack />
          </button>
          <h3 className="page-heading-fsl" style={{ marginTop: "38px", marginBottom: "3px" }}>
            Flight School Library
          </h3>
        </div>
      </div>

      <div className="course-edit-container-cie">
        <SuccessMessage
          show={successMsg.show}
          message={successMsg.text}
          onClose={function () { setSuccessMsg({ show: false, text: "" }); }}
        />
        <Toast
          message={errorMsg.show ? errorMsg.text : ""}
          type="error"
          onClose={function () { setErrorMsg({ show: false, text: "" }); }}
        />

        {/* Exit without Saving */}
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
                  onClick={function () { setShowExitConfirm(false); isNavigatingRef.current = false; }}
                >
                  Cancel
                </button>
                <button
                  className="btn confirm-btn"
                  onClick={function () {
                    setShowExitConfirm(false);
                    navigationConfirmedRef.current = true;
                    isNavigatingRef.current = false;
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
                <strong>{selectedModule ? selectedModule.title : ""}</strong> and all its lessons?
              </p>
              <div className="confirm-buttons">
                <button className="btn cancel-btn" onClick={function () { setShowDeleteModuleConfirm(false); }}>
                  Cancel
                </button>
                <button
                  className="btn confirm-btn"
                  onClick={function () {
                    if (!selectedModule) return;
                    if (selectedModule.isDraft) {
                      setDraftModules(function (prev) { return prev.filter(function (m) { return m._id !== selectedModule._id; }); });
                      setDraftLessonsByModule(function (prev) {
                        const next = { ...prev };
                        delete next[selectedModule._id];
                        return next;
                      });
                    } else {
                      setPendingDeleteModules(function (prev) { return prev.concat([selectedModule._id]); });
                      setCourse(function (prev) {
                        return { ...prev, modules: (prev.modules || []).filter(function (m) { return m._id !== selectedModule._id; }) };
                      });
                      setDraftLessonsByModule(function (prev) {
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

        {/* Confirm Lesson Deletion */}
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
                <strong>{(selectedLessonForDeletion && selectedLessonForDeletion.lesson) ? selectedLessonForDeletion.lesson.title : ""}</strong> from this module?
              </p>
              <div className="confirm-buttons">
                <button className="btn cancel-btn" onClick={function () { setShowDeleteLessonConfirm(false); }}>
                  Cancel
                </button>
                <button
                  className="btn confirm-btn"
                  onClick={function () {
                    const target = selectedLessonForDeletion;
                    if (!target) return;
                    const lesson = target.lesson;
                    const moduleId = target.moduleId;

                    const idStr = String(lesson && lesson._id ? lesson._id : "");
                    const isObjectId = /^[a-f0-9]{24}$/i.test(idStr);

                    if (lesson.isDraft || !isObjectId) {
                      // remove from drafts
                      setDraftModules(function (prev) {
                        return prev.map(function (m) {
                          return m._id === moduleId
                            ? { ...m, lessons: (m.lessons || []).filter(function (l) { return l._id !== lesson._id; }) }
                            : m;
                        });
                      });
                      setDraftLessonsByModule(function (prev) {
                        const next = { ...prev };
                        if (next[moduleId]) next[moduleId] = next[moduleId].filter(function (l) { return l._id !== lesson._id; });
                        return next;
                      });
                    } else {
                      // queue persisted lesson removal
                      setPendingDeleteLessons(function (prev) { return prev.concat([String(lesson._id)]); });
                      setCourse(function (prevCourse) {
                        return {
                          ...prevCourse,
                          modules: (prevCourse.modules || []).map(function (m) {
                            return m._id === moduleId
                              ? { ...m, lessons: (m.lessons || []).filter(function (l) { return String(l._id) !== String(lesson._id); }) }
                              : m;
                          }),
                        };
                      });
                    }

                    setSelectedModule(function (prev) {
                      return prev ? {
                        ...prev,
                        lessons: (prev.lessons || []).filter(function (l) { return String(l._id) !== String(lesson._id); }),
                      } : prev;
                    });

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
            <div>
              <button
                onClick={handleSaveCourse}
                className={"save-course-btn-cie " + (!hasChanges ? "disabled" : "")}
                disabled={!hasChanges}
              >
                Save Course
              </button>
            </div>
          </div>
          <div style={{ display: "flex", gap: "15px", alignItems: "center" }}>
            <div className="title-input-container-cie">
              <div className="input-with-edit-cie" onClick={handleCourseTitleAreaClick}>
                {courseTitleInEdit ? (
                  <>
                    <input
                      type="text"
                      value={courseTitle}
                      onChange={function (e) { setCourseTitle(e.target.value); }}
                      className="course-title-input-cie"
                      placeholder="Enter course title"
                      onBlur={commitCourseTitleEdit}
                      onKeyDown={function (e) {
                        if (e.key === "Enter") { e.preventDefault(); commitCourseTitleEdit(); }
                        if (e.key === "Escape") { e.preventDefault(); cancelCourseTitleEdit(); }
                      }}
                      onClick={function (e) { e.stopPropagation(); }}
                      autoFocus
                    />
                    <button
                      className="cancel-module-btn-cie"
                      onClick={function (e) { e.stopPropagation(); cancelCourseTitleEdit(); }}
                      onMouseDown={function (e) { e.preventDefault(); }}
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
                      onClick={function (e) { e.stopPropagation(); setShowCourseTitleDelete(true); }}
                    />
                    <button className="edit-btn-cie" onClick={handleCourseTitleEditClick}>
                      <span className="material-symbols-outlined">edit</span>
                    </button>
                  </>
                )}
              </div>
            </div>
            {showCourseTitleDelete && !courseTitleInEdit && (
              <>
                <button onClick={function () { setShowDeleteCourseConfirm(true); }} className="delete-course-btn-cie">
                  Delete Course
                </button>
                <button
                  onClick={function (e) { e.stopPropagation(); setShowCourseTitleDelete(false); }}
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
                Are you sure you want to delete course <strong>{course ? course.title : ""}</strong> and all its
                modules and lessons?
              </p>
              <div className="confirm-buttons">
                <button className="btn cancel-btn" onClick={function () { setShowDeleteCourseConfirm(false); }}>
                  Cancel
                </button>
                <button
                  className="btn confirm-btn"
                  onClick={async function () {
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
          <div className="groups-tags-container-cie">
            {groups
              .filter(function (g) { return selectedGroups.indexOf(g._id) >= 0; })
              .map(function (g) {
                return (
                  <div key={g._id} className="group-tag-cie selected" onClick={function () { handleGroupClick(g._id); }}>
                    {g.name}
                  </div>
                );
              })}

            <div className="group-search-cie">
              <Select
                options={groups
                  .filter(function (g) { return selectedGroups.indexOf(g._id) === -1; })
                  .map(function (g) { return ({ value: g._id, label: g.name }); })}
                onChange={function (selected) {
                  if (selected && selectedGroups.indexOf(selected.value) === -1) {
                    setSelectedGroups([].concat(selectedGroups, [selected.value]));
                  }
                }}
                placeholder="Search here…"
                classNamePrefix="custom-select"
                components={{ SingleValue: NoSingleValue }}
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
              <div style={{ display: "flex", gap: "15px", alignItems: "center" }}>
                <div className="title-input-container-cie">
                  <input type="text" value={selectedModule.title} readOnly className="course-title-input-cie" />
                </div>

                <>
                  <button onClick={function () { setShowDeleteModuleConfirm(true); }} className="delete-course-btn-cie">
                    Delete Module
                  </button>
                  <button className="cancel-course-btn-cie" onClick={handleCancelInline}>
                    Cancel
                  </button>
                </>
              </div>

              <div className="lesson-section-cie">
                <h2 className="section-header-cie">Lessons</h2>

                {selectedLessonForUpload ? (
                  <div className="lesson-detail-view-cie">
                    <div style={{ display: "flex", gap: "15px", alignItems: "center" }}>
                      <div className="title-input-container-cie">
                        <input
                          type="text"
                          value={selectedLessonForUpload.lesson.title}
                          readOnly
                          className="course-title-input-cie"
                        />
                      </div>
                      <button
                        onClick={function () {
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
                        onClick={function () {
                          setSelectedLessonForUpload(null);
                          setPptPages([]);
                        }}
                      >
                        Back to Lessons
                      </button>
                    </div>

                    {/* Hidden file input powering uploads */}
                    <input
                      ref={hiddenFileInputRef}
                      type="file"
                      accept=".pdf,.mp4,.ppt,.pptx"
                      style={{ display: "none" }}
                      onChange={handleHiddenFileChange}
                    />

                    <div style={{ marginTop: 16 }}>
                      {(selectedLessonForUpload &&
                        selectedLessonForUpload.lesson &&
                        selectedLessonForUpload.lesson.media &&
                        selectedLessonForUpload.lesson.media.objectKey) ? (
                        renderLessonMedia(selectedLessonForUpload.lesson)
                      ) : (
                        <UploadLessonInText
                          onUploadImage={handlePickFileForCurrentLesson}  // opens picker & uploads
                          onAddContext={function () { setShowTextInput(true); }}
                          showTextInput={showTextInput}
                          textValue={textInputValue}
                          onTextChange={setTextInputValue}
                          savedItems={savedItems}
                          onDeleteSavedItem={function (index) {
                            setSavedItems(function (prev) { return prev.filter(function (_x, i) { return i !== index; }); });
                          }}
                          onReorderSavedItems={function (dragIndex, dropIndex) {
                            setSavedItems(function (prev) {
                              const arr = prev.slice();
                              const item = arr[dragIndex];
                              arr.splice(dragIndex, 1);
                              arr.splice(dropIndex, 0, item);
                              return arr;
                            });
                          }}
                          onTextSave={function () {
                            setSavedItems(function (prev) { return prev.concat([{ type: "text", content: textInputValue }]); });
                            setShowTextInput(false);
                            setTextInputValue("");
                          }}
                          onTextCancel={function () {
                            setShowTextInput(false);
                            setTextInputValue("");
                          }}
                        />
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="lessons-list-cie">
                    {(selectedModule && selectedModule.lessons ? selectedModule.lessons : []).map(function (lesson) {
                      return (
                        <div key={lesson._id} className="lesson-item-cie">
                          <div className="input-with-edit-cie">
                            {(lessonsInEdit[lesson._id] !== undefined) ? (
                              <>
                                <input
                                  type="text"
                                  value={lessonsInEdit[lesson._id]}
                                  onChange={function (e) {
                                    setLessonsInEdit(function (prev) { return { ...prev, [lesson._id]: e.target.value }; });
                                  }}
                                  className="course-title-input-cie"
                                  onBlur={function () { commitLessonTitle(lesson._id, lesson.isDraft); }}
                                  onKeyDown={function (e) {
                                    if (e.key === "Enter") { e.preventDefault(); commitLessonTitle(lesson._id, lesson.isDraft); }
                                    if (e.key === "Escape") { e.preventDefault(); cancelLessonEdit(lesson._id, lesson.isDraft); }
                                  }}
                                />
                                <button
                                  className="cancel-module-btn-cie"
                                  onClick={function (e) { e.stopPropagation(); cancelLessonEdit(lesson._id, lesson.isDraft); }}
                                  onMouseDown={function (e) { e.preventDefault(); }}
                                >
                                  <span className="material-symbols-outlined">close</span>
                                </button>
                              </>
                            ) : (
                              <>
                                <div
                                  className="lesson-content-cie"
                                  onClick={function () {
                                    setSelectedLessonForUpload({ lesson: lesson, moduleId: selectedModule._id });
                                    const hasPages = lesson && lesson.media && Array.isArray(lesson.media.pages);
                                    setPptPages(hasPages ? lesson.media.pages.map(function (p, i) {
                                      return {
                                        id: p.id || ("slide-" + (i + 1)),
                                        title: (p.title !== undefined && p.title !== null) ? p.title : ("Slide " + (i + 1)),
                                        visible: (p.visible === false) ? false : true,
                                      };
                                    }) : []);
                                  }}
                                  style={{ cursor: "pointer" }}
                                >
                                  <h3 className="lesson-title-cie">
                                    {lesson.title}
                                    {lesson.isDraft && (
                                      <span className="module-draft-badge">Draft</span>
                                    )}
                                  </h3>
                                  {/* NOTE: file type chip removed as requested */}
                                </div>
                                <button
                                  className="edit-btn-cie"
                                  onClick={function (e) { e.stopPropagation(); handleLessonEditClick(e, lesson); }}
                                >
                                  <span className="material-symbols-outlined">edit</span>
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      );
                    })}
                    <button onClick={handleAddLesson} className="add-lesson-item-btn-cie">
                      Add New Lesson
                    </button>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="modules-list-cie">
              {allModules.map(function (module) {
                const isEditing = (modulesInEdit[module._id] !== undefined);
                return (
                  <div
                    key={module._id}
                    className="module-item-cie"
                    onClick={function () { if (!isEditing) handleModuleClick(module); }}
                  >
                    <div className="input-with-edit-cie">
                      {isEditing ? (
                        <>
                          <input
                            type="text"
                            value={modulesInEdit[module._id]}
                            onChange={function (e) {
                              setModulesInEdit(function (prev) { return { ...prev, [module._id]: e.target.value }; });
                            }}
                            className="course-title-input-cie"
                            onBlur={function () { commitModuleTitle(module._id, module.isDraft); }}
                            onKeyDown={function (e) {
                              if (e.key === "Enter") { e.preventDefault(); commitModuleTitle(module._id, module.isDraft); }
                              if (e.key === "Escape") { e.preventDefault(); cancelModuleEdit(module._id, module.isDraft); }
                            }}
                            onClick={function (e) { e.stopPropagation(); }}
                          />
                          <button
                            className="cancel-module-btn-cie"
                            onClick={function (e) { e.stopPropagation(); cancelModuleEdit(module._id, module.isDraft); }}
                            onMouseDown={function (e) { e.preventDefault(); }}
                          >
                            <span className="material-symbols-outlined">close</span>
                          </button>
                        </>
                      ) : (
                        <div className="module-content-cie">
                          <h3 className="module-title-cie">
                            {module.title}
                            {module.isDraft && <span className="module-draft-badge">Draft</span>}
                          </h3>
                          <button
                            className="edit-btn-cie"
                            onClick={function (e) {
                              e.stopPropagation();
                              editOriginalTitleRef.current = { ...editOriginalTitleRef.current, [module._id]: module.title };
                              setModulesInEdit(function (prev) { return { ...prev, [module._id]: module.title }; });
                              setTimeout(function () {
                                const inputs = document.querySelectorAll(".course-title-input-cie:not([readonly])");
                                const targetInput = Array.prototype.slice.call(inputs).find(function (input) { return input.value === module.title; });
                                if (targetInput) {
                                  targetInput.focus();
                                  targetInput.setSelectionRange(targetInput.value.length, targetInput.value.length);
                                }
                              }, 0);
                            }}
                            disabled={selectedModule && selectedModule._id === module._id}
                          >
                            <span className="material-symbols-outlined">edit</span>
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

        {/* ---------- Popups ---------- */}

        {/* Add Module popup — draft until Save */}
        <AddModule
          visible={showAddModule}
          existingTitles={[
            ].concat((course && course.modules ? course.modules : []).map(function (m) { return m.title; }),
                     draftModules.map(function (m) { return m.title; }))}
          onClose={function () { setShowAddModule(false); }}
          onAddDraft={function ({ title }) {
            const newId = "draftM-" + Date.now() + "-" + Math.random().toString(36).slice(2, 7);
            setDraftModules(function (prev) { return prev.concat([{ _id: newId, title: title, isDraft: true, lessons: [] }]); });
            setShowAddModule(false);
            setHasChanges(true);
            setSuccessMsg({ show: true, text: "Module added (draft)" });
          }}
        />

        {/* Add Lesson popup — draft until Save */}
        <AddLesson
          visible={showAddLesson}
          existingTitles={[
            ].concat((selectedModule && selectedModule.lessons ? selectedModule.lessons : []).map(function (l) { return l.title; }),
                     (draftLessonsByModule[(selectedModule && selectedModule._id) ? selectedModule._id : ""] || []).map(function (l) { return l.title; }))}
          onClose={function () { setShowAddLesson(false); }}
          onAddDraft={function ({ title, file }) {
            if (!selectedModule) return;
            const draftId = "draftL-" + Date.now() + "-" + Math.random().toString(36).slice(2, 7);
            const newLesson = { _id: draftId, title: title, isDraft: true, file: file };

            // track under draftLessonsByModule
            setDraftLessonsByModule(function (prev) {
              const key = selectedModule._id;
              const cur = prev[key] || [];
              const next = { ...prev };
              next[key] = cur.concat([newLesson]);
              return next;
            });

            // reflect in UI: selectedModule + course/draftModules view
            setSelectedModule(function (prev) {
              return prev ? { ...prev, lessons: (prev.lessons || []).concat([newLesson]) } : prev;
            });

            if (!(selectedModule && selectedModule.isDraft)) {
              // persisted module but lesson remains draft in UI until Save
              setCourse(function (prev) {
                return {
                  ...prev,
                  modules: (prev.modules || []).map(function (m) {
                    return m._id === selectedModule._id ? { ...m, lessons: (m.lessons || []).concat([newLesson]) } : m;
                  }),
                };
              });
            } else {
              setDraftModules(function (prev) {
                return prev.map(function (m) { return m._id === selectedModule._id ? { ...m, lessons: (m.lessons || []).concat([newLesson]) } : m; });
              });
            }

            setShowAddLesson(false);
            setHasChanges(true);
            setSuccessMsg({ show: true, text: "Lesson added (draft)" });
          }}
        />
      </div>
    </div>
  );
}
