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

  // queued lesson deletion
  const [showDeleteLessonConfirm, setShowDeleteLessonConfirm] = useState(false);
  const [pendingDeleteLessons, setPendingDeleteLessons] = useState([]); // lesson ids to delete on Save
  const [selectedLessonForDeletion, setSelectedLessonForDeletion] = useState(null); // {lesson, moduleId}

  // local drafts
  const [draftModules, setDraftModules] = useState([]); // [{_id,title,isDraft:true,lessons:[]}]
  // { [moduleId]: [{ _id, title, isDraft, file }] }  (file kept local until Save)
  const [draftLessonsByModule, setDraftLessonsByModule] = useState({});

  // remember original titles to support true "Cancel"
  const editOriginalTitleRef = useRef({});
  const lessonEditOriginalTitleRef = useRef({}); // per-lesson original titles

  const [showDeleteCourseConfirm, setShowDeleteCourseConfirm] = useState(false);
  const [showExitConfirm, setShowExitConfirm] = useState(false);

  // Lesson detail (for preview)
  const [selectedLessonForUpload, setSelectedLessonForUpload] = useState(null);

  // PPT page editing (local-only demo)
  const [pptPages, setPptPages] = useState([]);

  // Text area when no media
  const [showTextInput, setShowTextInput] = useState(false);
  const [textInputValue, setTextInputValue] = useState("");
  const [savedItems, setSavedItems] = useState([]);

  useEffect(() => {
    if (id) {
      fetchCourse();
      fetchGroups();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  useEffect(() => {
    if (selectedLessonForUpload && selectedLessonForUpload.lesson) {
      const items = (selectedLessonForUpload.lesson.savedItems || []).map((item) => {
        if (item.type === "image" && item.content) {
          const parts = item.imageUrl.split("/");
          const fileName = parts[parts.length - 1];
          console.log("Mapping image item to API URL:", item.imageUrl, "->", fileName);
          return {
            ...item,
            imageUrl: `${API_BASE}/api/media/image/${encodeURIComponent(fileName)}`,
          };
        }
        return item;
      });
      setSavedItems(items);
    } else {
      setSavedItems([]);
    }
  }, [selectedLessonForUpload]);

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

  // ---------- uploader helper (used by Save Course for draft files) ----------
  async function uploadToServer(file) {
    if (!file) return null;
    const fd = new FormData();
    fd.append("file", file); // must be "file" to match backend
    const res = await fetch(`${API_BASE}/api/media/upload`, {
      method: "POST",
      body: fd,
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err?.message || "Upload failed");
    }
    const data = await res.json();
    // expecting: { ok:true, file:{ fileName, fileUrl, mime, size, title, uploadedAt, kind? } }
    return data.file || null;
  }

  // upload if item is image with a File object, else return unchanged
  async function uploadImageAndReturnUrl(item) {
    if (item.type === "image" && item.file instanceof File) {
      const uploaded = await uploadToServer(item.file);
      return { ...item, imageUrl: uploaded.fileUrl };
    }
    return item;
  }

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
        await axios.put(`${API_BASE}/api/course/module/${m._id}`, {
          title: m.title,
        });
        for (const l of m.lessons) {
          const idStr = String(l._id || "");
          if (!/^[a-f0-9]{24}$/i.test(idStr)) continue; // drafts skipped
          await axios.put(`${API_BASE}/api/course/lessons/${l._id}`, {
            title: l.title,
          });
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
        // Create the module first
        await axios.post(`${API_BASE}/api/course/${id}/modules`, {
          title: d.title,
        });

        // refetch to get created module id
        const latest = await (await axios.get(`${API_BASE}/api/course/${id}`)).data;
        const created = (latest?.modules || []).find(
          (m) => m.title.trim().toLowerCase() === d.title.trim().toLowerCase()
        );
        if (!created) continue;

        // Combine lessons from module popup + draftLessonsByModule
        const allDraftLessons = [
          ...(d.lessons || []), // ⬅ includes first lesson from AddModule (now captured)
          ...(draftLessonsByModule[d._id] || []),
        ];

        // Deduplicate by title
        const seen = new Set();
        const uniqueLessons = [];
        for (const l of allDraftLessons) {
          const key = String(l.title || "").trim().toLowerCase();
          if (!key || seen.has(key)) continue;
          seen.add(key);
          uniqueLessons.push(l);
        }

        for (const l of uniqueLessons) {
          const fileMeta = await uploadIfAny(l.file);
          await axios.post(
            `${API_BASE}/api/course/modules/${created._id}/lessons`,
            fileMeta ? { title: l.title.trim(), file: fileMeta } : { title: l.title.trim() }
          );
        }
      }

      // 5) Persist draft lessons for existing (persisted) modules — WITH FILES
      for (const [modId, drafts] of Object.entries(draftLessonsByModule)) {
        const belongsToDraftModule = draftModules.some((m) => m._id === modId);
        if (belongsToDraftModule) continue; // handled above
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

      // 6) Update existing lessons with savedItems (images + text)
      if (selectedLessonForUpload?.lesson?._id) {
        try {
          // upload new images first
          const uploadedItems = await Promise.all(savedItems.map(uploadImageAndReturnUrl));

          await axios.put(`${API_BASE}/api/course/lessons/${selectedLessonForUpload.lesson._id}/content`, {
            savedItems: uploadedItems,
          });
        } catch (err) {
          console.error("Failed to update lesson savedItems:", err);
        }
      }

      // 7) Refresh & clear draft/edit state
      const latestCourse = await fetchCourse();
      setDraftModules([]);
      setDraftLessonsByModule({});
      setModulesInEdit({});
      setLessonsInEdit({});
      setPendingDeleteModules([]);
      setPendingDeleteLessons([]);
      lessonEditOriginalTitleRef.current = {};
      if (selectedModule?._id) {
        const refreshed = latestCourse.modules.find(
          (m) => m._id === selectedModule._id
        );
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

  // ---------- Module interactions ----------
  const handleModuleClick = (module) => {
    const editedModule = {
      ...module,
      title: modulesInEdit[module._id] ?? module.title,
      lessons: (module.lessons || []).map((l) => ({
        ...l,
        title: lessonsInEdit[l._id] ?? l.title,
      })),
    };

    // revoke any previous local URL to avoid leaks
    if (selectedLessonForUpload?.lesson?._localUrl) {
      try {
        URL.revokeObjectURL(selectedLessonForUpload.lesson._localUrl);
      } catch {}
    }

    setSelectedModule(editedModule);
    setSelectedLessonForUpload(null);
  };

  const handleAddModule = () => setShowAddModule(true);

  const commitModuleTitle = (moduleId, isDraft) => {
    const newTitle = (modulesInEdit[moduleId] || "").trim();
    if (!newTitle) {
      cancelModuleEdit(moduleId, isDraft);
    } else {
      // client-side duplicate check across persisted + draft (excluding queued deletes)
      const norm = newTitle.toLowerCase();
      const allModulesForCheck = [
        ...(course?.modules || []).filter((m) => !pendingDeleteModules.includes(m._id)),
        ...draftModules,
      ];
      const conflict = allModulesForCheck.find(
        (m) =>
          String(m._id) !== String(moduleId) &&
          String(m.title || "").trim().toLowerCase() === norm
      );
      if (conflict) {
        setErrorMsg({
          show: true,
          text: `A module with "${conflict.title}" already exists in this course.`,
        });
        cancelModuleEdit(moduleId, isDraft);
      } else {
        if (isDraft) {
          setDraftModules((prev) =>
            prev.map((m) => (m._id === moduleId ? { ...m, title: newTitle } : m))
          );
        } else {
          setCourse((prev) => ({
            ...prev,
            modules: (prev.modules || []).map((m) =>
              m._id === moduleId ? { ...m, title: newTitle } : m
            ),
          }));
        }
        setModulesInEdit((prev) => {
          const next = { ...prev };
          delete next[moduleId];
          return next;
        });
      }
    }
  };

  const cancelModuleEdit = (moduleId, isDraft) => {
    const original = editOriginalTitleRef.current[moduleId];
    if (isDraft) {
      setDraftModules((prev) =>
        prev.map((m) => (m._id === moduleId ? { ...m, title: original } : m))
      );
    } else {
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
    delete editOriginalTitleRef.current[moduleId];
  };

  // ---------- Lesson interactions ----------
  const handleAddLesson = () => {
    if (!selectedModule) return;
    setShowAddLesson(true);
  };

  const handleLessonEditClick = (e, lesson) => {
    e.stopPropagation();
    setLessonsInEdit((prev) => ({ ...prev, [lesson._id]: lesson.title }));
    lessonEditOriginalTitleRef.current = {
      ...lessonEditOriginalTitleRef.current,
      [lesson._id]: lesson.title,
    };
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

  const commitLessonTitle = (lessonId, isDraft) => {
    const newTitle = (lessonsInEdit[lessonId] || "").trim();
    if (!newTitle) {
      cancelLessonEdit(lessonId, isDraft);
      return;
    }
    // duplicate check within current module (draft + persisted, excluding queued deletes)
    const norm = newTitle.toLowerCase();
    const inModule = (selectedModule?.lessons || []).filter(
      (l) => !pendingDeleteLessons.includes(String(l._id))
    );
    const conflict = inModule.find(
      (l) =>
        String(l._id) !== String(lessonId) &&
        String(l.title || "").trim().toLowerCase() === norm
    );
    if (conflict) {
      setErrorMsg({
        show: true,
        text: `A lesson with "${conflict.title}" already exists in this module.`,
      });
      cancelLessonEdit(lessonId, isDraft);
      return;
    }

    if (isDraft) {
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
    // revoke temp preview if any
    if (selectedLessonForUpload?.lesson?._localUrl) {
      try {
        URL.revokeObjectURL(selectedLessonForUpload.lesson._localUrl);
      } catch {}
    }
    setSelectedModule(null);
    setShowCourseTitleDelete(false);
    setCourseTitleInEdit(false);
    setSelectedLessonForUpload(null);
    setPptPages([]);
  };

  // ---------- Course title editing ----------
  const [showCourseTitleDelete, setShowCourseTitleDelete] = useState(false);

  const handleCourseTitleEditClick = (e) => {
    e.stopPropagation();
    setCourseTitleInEdit(true);
    setOriginalCourseTitle(courseTitle);
    setShowCourseTitleDelete(false);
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
    if (!courseTitleInEdit) setShowCourseTitleDelete(true);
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

  // ---------- change detector ----------
  const checkForChanges = () => {
    if (!originalCourse) return false;

    const titleChanged = courseTitle !== originalCourse.title;
    const currentGroups = [...selectedGroups].sort();
    const originalGroups = [...originalCourse.accessGroups].sort();
    const groupsChanged =
      JSON.stringify(currentGroups) !== JSON.stringify(originalGroups);

    const hasInlineEdits =
      Object.keys(modulesInEdit).length > 0 ||
      Object.keys(lessonsInEdit).length > 0;

    const hasDrafts =
      draftModules.length > 0 || Object.keys(draftLessonsByModule).length > 0;

    const hasPendingModuleDeletes = pendingDeleteModules.length > 0;
    const hasPendingLessonDeletes = pendingDeleteLessons.length > 0;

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
      moduleTitlesChanged = true;
    }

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
    // eslint-disable-next-line react-hooks/exhaustive-deps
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

    const interceptNavigation = (originalMethod) => {
      return function (...args) {
        if (hasChanges && !navigationConfirmedRef.current && !isNavigatingRef.current) {
          isNavigatingRef.current = true;
          setShowExitConfirm(true);
          return;
        }
        navigationConfirmedRef.current = false;
        isNavigatingRef.current = false;
        return originalMethod.apply(this, args);
      };
    };

    window.history.pushState = interceptNavigation(originalPushState);
    window.history.replaceState = interceptNavigation(originalReplaceState);

    const handlePopState = () => {
      if (hasChanges && !navigationConfirmedRef.current && !isNavigatingRef.current) {
        isNavigatingRef.current = true;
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
      window.history.pushState = originalPushState;
      window.history.replaceState = originalReplaceState;
      window.removeEventListener("popstate", handlePopState);
    };
  }, [hasChanges]);

  // Persisted first, drafts at the end
  const allModules = [...(course?.modules || []), ...draftModules];

  // ---------- Initialise/clear PPT pages safely (NO setState in render) ----------
  useEffect(() => {
    const l = selectedLessonForUpload?.lesson;
    if (!l) {
      setPptPages([]);
      return;
    }
    const kind = (l?.media?.kind || l?._localKind || "").toLowerCase();
    if ((kind === "ppt" || kind === "pptx") && Array.isArray(l?.media?.pages)) {
      setPptPages(
        l.media.pages.map((p, i) => ({
          id: p.id || `slide-${i + 1}`,
          title: p.title ?? `Slide ${i + 1}`,
          visible: p.visible !== false,
        }))
      );
    } else {
      setPptPages([]);
    }
  }, [selectedLessonForUpload]);

  // ---------- Inline Media Renderer with local (unsaved) preview support ----------
  const renderLessonMedia = (lesson) => {
    // if we have a local temp url (draft file before save), use that first
    if (!lesson?.media?.objectKey && lesson?._localUrl) {
      const k = (lesson?._localKind || "").toLowerCase();
      if (k === "pdf") {
        return (
          <div className="media-pdf-wrap">
            <iframe
              title={`${lesson.title} PDF (unsaved)`}
              src={lesson._localUrl}
              style={{ width: "100%", height: "70vh", border: "none" }}
            />
          </div>
        );
      }
      if (k === "mp4") {
        return (
          <div className="media-video-wrap">
            <video
              style={{ width: "100%", maxHeight: "70vh" }}
              src={lesson._localUrl}
              controls
              preload="metadata"
            />
          </div>
        );
      }
      if (k === "ppt" || k === "pptx") {
        return (
          <div className="media-placeholder" style={{ padding: 12 }}>
            <em>Slides selected (unsaved). Download to view:</em>
            <div style={{ marginTop: 8 }}>
              <a className="btn" href={lesson._localUrl} download>
                Download
              </a>
            </div>
          </div>
        );
      }
    }

    // Otherwise, fall back to server stream
    const src = `${API_BASE}/api/media/lesson/${lesson._id}/stream`;
    const kind = lesson?.media?.kind; // "pdf" | "mp4" | "ppt" | "pptx" | undefined

    if (!lesson.media?.objectKey) {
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
            title={`${lesson.title} PDF`}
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
      const updateTitle = (pid, val) =>
        setPptPages((prev) => prev.map((p) => (p.id === pid ? { ...p, title: val } : p)));
      const toggleVisible = (pid) =>
        setPptPages((prev) =>
          prev.map((p) => (p.id === pid ? { ...p, visible: !p.visible } : p))
        );
      const handleSavePages = async () => {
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
            {(pptPages || []).map((pg, idx) => (
              <div key={pg.id} className="ppt-slide-row">
                <div className="ppt-slide-index">{idx + 1}</div>
                <input
                  className="ppt-slide-title"
                  value={pg.title}
                  onChange={(e) => updateTitle(pg.id, e.target.value)}
                  placeholder={`Slide ${idx + 1}`}
                />
                <label className="ppt-slide-visible">
                  <input
                    type="checkbox"
                    checked={pg.visible}
                    onChange={() => toggleVisible(pg.id)}
                  />
                  Visible
                </label>
              </div>
            ))}
            {(pptPages || []).length === 0 && (
              <div className="media-placeholder">
                <em>No slides indexed for this PPT yet.</em>
              </div>
            )}
          </div>

          <div className="ppt-note">
            <small>
              PPT/PPTX cannot be previewed inline without a converter. (UI only for now)
            </small>
            <div style={{ marginTop: 8 }}>
              <a className="btn" href={src} download>
                Download PPT
              </a>
            </div>
          </div>
        </div>
      );
    }

    return (
      <div className="media-unknown">
        <em>Unsupported media type: {lesson.media?.mime || "unknown"}</em>
      </div>
    );
  };

  if (!course) return <div>Loading course...</div>;

  return (
    <div
      className="dashboard-fsl"
      onClick={() => {
        if (!courseTitleInEdit) setShowCourseTitleDelete(false);
      }}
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
          onClose={() => setSuccessMsg({ show: false, text: "" })}
        />
        <Toast
          message={errorMsg.show ? errorMsg.text : ""}
          type="error"
          onClose={() => setErrorMsg({ show: false, text: "" })}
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
                <button className="btn cancel-btn" onClick={() => setShowDeleteModuleConfirm(false)}>
                  Cancel
                </button>
                <button
                  className="btn confirm-btn"
                  onClick={() => {
                    if (!selectedModule) return;
                    if (selectedModule.isDraft) {
                      setDraftModules((prev) => prev.filter((m) => m._id !== selectedModule._id));
                      setDraftLessonsByModule((prev) => {
                        const next = { ...prev };
                        delete next[selectedModule._id];
                        return next;
                      });
                    } else {
                      setPendingDeleteModules((prev) => [...prev, selectedModule._id]);
                      setCourse((prev) => ({
                        ...prev,
                        modules: prev.modules.filter((m) => m._id !== selectedModule._id),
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
                <strong>{selectedLessonForDeletion?.lesson?.title}</strong> from this module?
              </p>
              <div className="confirm-buttons">
                <button className="btn cancel-btn" onClick={() => setShowDeleteLessonConfirm(false)}>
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
                      // remove from drafts
                      setDraftModules((prev) =>
                        prev.map((m) =>
                          m._id === moduleId
                            ? { ...m, lessons: (m.lessons || []).filter((l) => l._id !== lesson._id) }
                            : m
                        )
                      );
                      setDraftLessonsByModule((prev) => {
                        const next = { ...prev };
                        if (next[moduleId]) next[moduleId] = next[moduleId].filter((l) => l._id !== lesson._id);
                        return next;
                      });
                    } else {
                      // queue persisted lesson removal
                      setPendingDeleteLessons((prev) => [...prev, String(lesson._id)]);
                      setCourse((prevCourse) => ({
                        ...prevCourse,
                        modules: (prevCourse.modules || []).map((m) =>
                          m._id === moduleId
                            ? { ...m, lessons: (m.lessons || []).filter((l) => String(l._id) !== String(lesson._id)) }
                            : m
                        ),
                      }));
                    }

                    setSelectedModule((prev) =>
                      prev
                        ? { ...prev, lessons: (prev.lessons || []).filter((l) => String(l._id) !== String(lesson._id)) }
                        : prev
                    );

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
                className={`save-course-btn-cie ${!hasChanges ? "disabled" : ""}`}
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
                      onMouseDown={(e) => e.preventDefault()}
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
                    <button className="edit-btn-cie" onClick={handleCourseTitleEditClick}>
                      <span className="material-symbols-outlined">edit</span>
                    </button>
                  </>
                )}
              </div>
            </div>
            {showCourseTitleDelete && !courseTitleInEdit && (
              <>
                <button onClick={() => setShowDeleteCourseConfirm(true)} className="delete-course-btn-cie">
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
                Are you sure you want to delete course <strong>{course?.title}</strong> and all its
                modules and lessons?
              </p>
              <div className="confirm-buttons">
                <button className="btn cancel-btn" onClick={() => setShowDeleteCourseConfirm(false)}>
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
          <div className="groups-tags-container-cie">
            {groups
              .filter((g) => selectedGroups.includes(g._id))
              .map((g) => (
                <div key={g._id} className="group-tag-cie selected" onClick={() => handleGroupClick(g._id)}>
                  {g.name}
                </div>
              ))}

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
                  <button
                    onClick={() => setShowDeleteModuleConfirm(true)}
                    className="delete-course-btn-cie"
                  >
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
                        onClick={() => {
                          if (selectedLessonForUpload?.lesson?._localUrl) {
                            try {
                              URL.revokeObjectURL(selectedLessonForUpload.lesson._localUrl);
                            } catch {}
                          }
                          setSelectedLessonForUpload(null);
                          setPptPages([]);
                        }}
                      >
                        Back to Lessons
                      </button>
                    </div>

                    <div style={{ marginTop: 16 }}>
                      {selectedLessonForUpload.lesson?.media?.objectKey || selectedLessonForUpload.lesson?._localUrl ? (
                        renderLessonMedia(selectedLessonForUpload.lesson)
                      ) : (
                        <UploadLessonInText
                          onUploadImage={(file) => {
                            const localUrl = URL.createObjectURL(file);
                            setSavedItems((prev) => [
                              ...prev,
                              { type: "image", file, imageUrl: localUrl, content: file.name, order: prev.length }, 
                            ]);
                            setHasChanges(true);
                          }}
                          onAddContext={() => setShowTextInput(true)}
                          showTextInput={showTextInput}
                          textValue={textInputValue}
                          onTextChange={setTextInputValue}
                          savedItems={savedItems}
                          onDeleteSavedItem={(index) => {
                            setSavedItems((prev) => prev.filter((_, i) => i !== index))
                            setHasChanges(true);
                          }}
                          onReorderSavedItems={(dragIndex, dropIndex) => {
                            setSavedItems((prev) => {
                              const arr = [...prev];
                              const item = arr[dragIndex];
                              arr.splice(dragIndex, 1);
                              arr.splice(dropIndex, 0, item);
                              return arr;
                            });
                            setHasChanges(true);
                          }}
                          onTextSave={() => {
                            setSavedItems((prev) => [
                              ...prev,
                              { type: "text", content: textInputValue, order: prev.length },
                            ]);
                            setShowTextInput(false);
                            setTextInputValue("");
                            setHasChanges(true);
                          }}
                          onTextCancel={() => {
                            setShowTextInput(false);
                            setTextInputValue("");
                          }}
                        />
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="lessons-list-cie">
                    {selectedModule.lessons?.map((lesson) => (
                      <div key={lesson._id} className="lesson-item-cie">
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
                                onBlur={() => commitLessonTitle(lesson._id, lesson.isDraft)}
                                onKeyDown={(e) => {
                                  if (e.key === "Enter") {
                                    e.preventDefault();
                                    commitLessonTitle(lesson._id, lesson.isDraft);
                                  }
                                  if (e.key === "Escape") {
                                    e.preventDefault();
                                    cancelLessonEdit(lesson._id, lesson.isDraft);
                                  }
                                }}
                              />
                              <button
                                className="cancel-module-btn-cie"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  cancelLessonEdit(lesson._id, lesson.isDraft);
                                }}
                                onMouseDown={(e) => e.preventDefault()}
                              >
                                <span className="material-symbols-outlined">close</span>
                              </button>
                            </>
                          ) : (
                            <>
                              <div
                                className="lesson-content-cie"
                                onClick={() => {
                                  // revoke previous temp URL (if any)
                                  if (selectedLessonForUpload?.lesson?._localUrl) {
                                    try {
                                      URL.revokeObjectURL(selectedLessonForUpload.lesson._localUrl);
                                    } catch {}
                                  }

                                  // If this is a draft with a local File, create a temp URL for preview
                                  let localUrl = null;
                                  let localKind = null;
                                  const f = lesson.file;
                                  if (!lesson?.media?.objectKey && f instanceof File) {
                                    try {
                                      localUrl = URL.createObjectURL(f);
                                    } catch {}
                                    const name = (f.name || "").toLowerCase();
                                    if (name.endsWith(".pdf")) localKind = "pdf";
                                    else if (name.endsWith(".mp4")) localKind = "mp4";
                                    else if (name.endsWith(".ppt")) localKind = "ppt";
                                    else if (name.endsWith(".pptx")) localKind = "pptx";
                                  }

                                  setSelectedLessonForUpload({
                                    lesson: { ...lesson, _localUrl: localUrl, _localKind: localKind },
                                    moduleId: selectedModule._id,
                                  });
                                }}
                                style={{ cursor: "pointer" }}
                              >
                                <h3 className="lesson-title-cie">
                                  {lesson.title}
                                  {lesson.isDraft && (
                                    <span className="module-draft-badge">Draft</span>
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
                                <span className="material-symbols-outlined">edit</span>
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    ))}
                    <button onClick={handleAddLesson} className="add-lesson-item-btn-cie">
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
                            onBlur={() => commitModuleTitle(module._id, module.isDraft)}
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
                            onClick={(e) => e.stopPropagation()}
                          />
                          <button
                            className="cancel-module-btn-cie"
                            onClick={(e) => {
                              e.stopPropagation();
                              cancelModuleEdit(module._id, module.isDraft);
                            }}
                            onMouseDown={(e) => e.preventDefault()}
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
                            onClick={(e) => {
                              e.stopPropagation();
                              editOriginalTitleRef.current = {
                                ...editOriginalTitleRef.current,
                                [module._id]: module.title,
                              };
                              setModulesInEdit((prev) => ({
                                ...prev,
                                [module._id]: module.title,
                              }));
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

        {/* ---------- POPUPS ---------- */}

        {/* Add Module popup — now truly draft until Save, and captures lesson + file */}
        <AddModule
          visible={showAddModule}
          existingTitles={[
            ...(course?.modules || []).map((m) => m.title),
            ...draftModules.map((m) => m.title),
          ]}
          onClose={() => setShowAddModule(false)}
          onAddDraft={({ title, lessonTitle, file }) => {
            const newModuleId = `draftM-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

            // If user provided lesson title or file, create an initial draft lesson
            const initialLessons = [];
            if ((lessonTitle && lessonTitle.trim()) || file) {
              const draftLessonId = `draftL-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
              initialLessons.push({
                _id: draftLessonId,
                title: (lessonTitle || "").trim() || (file?.name ? file.name : "New Lesson"),
                isDraft: true,
                file: file || null, // keep File locally until Save
              });

              // Mirror it in draftLessonsByModule so Save Course picks it up too
              setDraftLessonsByModule((prev) => ({
                ...prev,
                [newModuleId]: [...(prev[newModuleId] || []), initialLessons[0]],
              }));
            }

            setDraftModules((prev) => [
              ...prev,
              { _id: newModuleId, title, isDraft: true, lessons: initialLessons },
            ]);

            setShowAddModule(false);
            setHasChanges(true);
            setSuccessMsg({ show: true, text: "Module added (draft)" });
          }}
        />

        {/* Add Lesson popup — ALWAYS draft (even for persisted module) until Save */}
        <AddLesson
          visible={showAddLesson}
          existingTitles={[
            ...(selectedModule?.lessons || []).map((l) => l.title),
            ...(draftLessonsByModule[selectedModule?._id] || []).map((l) => l.title),
          ]}
          onClose={() => setShowAddLesson(false)}
          onAddDraft={({ title, file }) => {
            if (!selectedModule) return;
            const draftId = `draftL-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
            const newLesson = { _id: draftId, title, isDraft: true, file };

            // track under draftLessonsByModule (for Save)
            setDraftLessonsByModule((prev) => ({
              ...prev,
              [selectedModule._id]: [...(prev[selectedModule._id] || []), newLesson],
            }));

            // reflect in UI: selectedModule + course/draftModules view
            setSelectedModule((prev) =>
              prev ? { ...prev, lessons: [...(prev.lessons || []), newLesson] } : prev
            );

            if (!selectedModule.isDraft) {
              // persisted module but lesson stays local draft until Save
              setCourse((prev) => ({
                ...prev,
                modules: (prev.modules || []).map((m) =>
                  m._id === selectedModule._id
                    ? { ...m, lessons: [...(m.lessons || []), newLesson] }
                    : m
                ),
              }));
            } else {
              setDraftModules((prev) =>
                prev.map((m) =>
                  m._id === selectedModule._id
                    ? { ...m, lessons: [...(m.lessons || []), newLesson] }
                    : m
                )
              );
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