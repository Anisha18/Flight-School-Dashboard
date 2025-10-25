// src/components/CourseInfoEdit.jsx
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
import LessonSlidesManager from "./lessonSlidesManager";
import UploadFileModal from "./uploadFileModal.js";

const API_BASE = process.env.REACT_APP_API_BASE;

const IconBack = () => (
  <span className="material-symbols-outlined">arrow_back</span>
);

export default function CourseInfoEdit() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const id = searchParams.get("id");

  const [course, setCourse] = useState(null);
  const [courseTitle, setCourseTitle] = useState("");
  const [groups, setGroups] = useState([]);
  const [selectedGroups, setSelectedGroups] = useState([]);
  const [selectedModule, setSelectedModule] = useState(null);

  const [modulesInEdit, setModulesInEdit] = useState({});
  const [lessonsInEdit, setLessonsInEdit] = useState({});
  const [courseTitleInEdit, setCourseTitleInEdit] = useState(false);
  const [originalCourseTitle, setOriginalCourseTitle] = useState("");

  const [originalCourse, setOriginalCourse] = useState(null);
  const [hasChanges, setHasChanges] = useState(false);

  const [successMsg, setSuccessMsg] = useState({ show: false, text: "" });
  const [errorMsg, setErrorMsg] = useState({ show: false, text: "" });

  const [showDeleteModuleConfirm, setShowDeleteModuleConfirm] = useState(false);
  const [pendingDeleteModules, setPendingDeleteModules] = useState([]);
  const [showAddModule, setShowAddModule] = useState(false);

  const [showAddLesson, setShowAddLesson] = useState(false);

  const [showDeleteLessonConfirm, setShowDeleteLessonConfirm] = useState(false);
  const [pendingDeleteLessons, setPendingDeleteLessons] = useState([]);
  const [selectedLessonForDeletion, setSelectedLessonForDeletion] =
    useState(null);

  const [draftModules, setDraftModules] = useState([]);
  const [draftLessonsByModule, setDraftLessonsByModule] = useState({});

  const editOriginalTitleRef = useRef({});
  const lessonEditOriginalTitleRef = useRef({});

  const [showDeleteCourseConfirm, setShowDeleteCourseConfirm] = useState(false);
  const [showExitConfirm, setShowExitConfirm] = useState(false);

  const [selectedLessonForUpload, setSelectedLessonForUpload] = useState(null);

  // ---------------- DRAFT CONTENT (images + text for *draft* lessons) ----------------
  const [draftContentByLesson, setDraftContentByLesson] = useState({});

  // ---------------- Manual content for the currently open lesson ----------------
  const [showTextInput, setShowTextInput] = useState(false);
  const [textInputValue, setTextInputValue] = useState("");
  const [savedItems, setSavedItems] = useState([]);

  // ---------------- Upload file modal for the currently open lesson ----------------
  const [showUploadFileModal, setShowUploadFileModal] = useState(false);

  // Slides state (single active lesson view)
  const [slidesState, setSlidesState] = useState({
    lessonId: null,
    slides: [],
    originalKeys: new Set(),
    rev: Date.now(),
    dirty: false,
  });
  const [slidesBusy, setSlidesBusy] = useState(false);

  // Cache: lessonId -> { slides, originalKeys:Set, rev, dirty }
  const [slidesDrafts, setSlidesDrafts] = useState({});

  // --- Conversion polling state (for progress bar + auto-refresh) ---
  const [conversionStatus, setConversionStatus] = useState({
    state: "idle", // 'idle' | 'processing' | 'done' | 'error'
    progress: null,
    message: "",
  });
  const pollTimerRef = useRef(null);
  const pollTriesRef = useRef(0);
  const lastLessonPolledRef = useRef(null);

  // baseline snapshots for a lesson -> stringified minimal representation
  const savedItemsBaselineRef = useRef({}); // { [lessonId]: snapshotString }

  // set of lessonIds that have content edits that need saving
  const contentDirtyLessonsRef = useRef(new Set());
  const [contentDirtyCount, setContentDirtyCount] = useState(0);

  function makeSavedItemsSnapshot(items) {
    const arr = (items || [])
      .map((it) => {
        if (!it) return null;
        if (it.type === "image") {
          const fileName =
            it.file?.name ||
            (typeof it.imageUrl === "string"
              ? decodeURIComponent(String(it.imageUrl).split("/").pop() || "")
              : "");
          return { type: "image", key: fileName, content: it.content || "" };
        }
        return { type: "text", content: String(it.content || "") };
      })
      .filter(Boolean);
    return JSON.stringify(arr);
  }

  function markLessonDirty(lessonId, dirty = true) {
    if (!lessonId) return;
    if (dirty) contentDirtyLessonsRef.current.add(String(lessonId));
    else contentDirtyLessonsRef.current.delete(String(lessonId));
    setContentDirtyCount(contentDirtyLessonsRef.current.size);
  }

  // NEW: stash open lesson manual content (for both drafts & persisted)
  function stashOpenLessonContent() {
    const l = selectedLessonForUpload?.lesson;
    if (!l?._id) return;
    setDraftContentByLesson((prev) => ({ ...prev, [l._id]: savedItems }));
    // keep Save enabled and ensure 5.c considers this lesson
    markLessonDirty(l._id, true);
  }

  useEffect(() => {
    if (id) {
      fetchCourse();
      fetchGroups();
    }
    return () => {
      if (pollTimerRef.current) clearTimeout(pollTimerRef.current);
      lastLessonPolledRef.current = null;
    };
  }, [id]);

  // When opening a lesson without media (manual content flow):
  useEffect(() => {
    const l = selectedLessonForUpload?.lesson;
    if (!l) {
      setSavedItems([]);
      return;
    }

    if (l.isDraft) {
      const cached = draftContentByLesson[l._id] || [];
      setSavedItems(cached);
      savedItemsBaselineRef.current[l._id] = makeSavedItemsSnapshot(cached);
      markLessonDirty(l._id, false);
      return;
    }

    // Persisted lessons: restore any cached unsaved content before DB data
    if (!l.isDraft && draftContentByLesson[l._id]) {
      const cached = draftContentByLesson[l._id];
      setSavedItems(cached);
      savedItemsBaselineRef.current[l._id] = makeSavedItemsSnapshot(cached);
      markLessonDirty(l._id, true);
      return;
    }

    const items = (l.savedItems || []).map((item) => {
      if (item?.type === "image" && typeof item.imageUrl === "string") {
        const parts = item.imageUrl.split("/");
        const key = decodeURIComponent(parts[parts.length - 1] || "");
        return {
          ...item,
          imageUrl: `${API_BASE}/api/media/image/${encodeURIComponent(key)}`,
        };
      }
      return item;
    });

    setSavedItems(items);
    savedItemsBaselineRef.current[l._id] = makeSavedItemsSnapshot(items);
    markLessonDirty(l._id, false);
  }, [selectedLessonForUpload, draftContentByLesson]);

  const handleBackClick = () => {
    if (hasChanges) setShowExitConfirm(true);
    else navigate("/media");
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

  // ---------- Upload helpers for manual content ----------
  async function uploadToServer(file) {
    if (!file) return null;
    const fd = new FormData();
    fd.append("file", file);
    const res = await fetch(`${API_BASE}/api/media/upload`, {
      method: "POST",
      body: fd,
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err?.message || "Upload failed");
    }
    const data = await res.json();
    return data.file || null; // { fileName, fileUrl, mime, size, title }
  }

  async function materializeSavedItem(item, index) {
    if (item?.type === "image") {
      if (
        item.imageUrl &&
        !String(item.imageUrl).startsWith("blob:") &&
        !item.file
      ) {
        const parts = String(item.imageUrl).split("/");
        const key = decodeURIComponent(parts[parts.length - 1] || "");
        return {
          type: "image",
          imageUrl: `${API_BASE}/api/media/image/${encodeURIComponent(key)}`,
          content: item.content || "",
          order: Number.isFinite(item.order) ? item.order : index,
        };
      }
      if (item.file instanceof File) {
        const uploaded = await uploadToServer(item.file);
        const key = uploaded?.fileName || "";
        return {
          type: "image",
          imageUrl: `${API_BASE}/api/media/image/${encodeURIComponent(key)}`,
          content: item.content || uploaded?.title || "",
          order: Number.isFinite(item.order) ? item.order : index,
        };
      }
      return null;
    }
    return {
      type: "text",
      content: String(item?.content || ""),
      order: Number.isFinite(item?.order) ? item.order : index,
    };
  }

  // ---------- Slides (LOCAL + CACHE) ----------
  async function loadLessonSlides(lessonId, { preferCache = true } = {}) {
    setSlidesBusy(true);
    try {
      if (preferCache && slidesDrafts[lessonId]) {
        const cached = slidesDrafts[lessonId];
        setSlidesState({ lessonId, ...cached, rev: Date.now() });
        return cached.slides.length;
      }

      const { data } = await axios.get(
        `${API_BASE}/api/course/lessons/${lessonId}/pages`
      );
      const pages = Array.isArray(data?.pages) ? data.pages : [];
      const slides = pages.map((p, i) => ({
        id: p.objectKey || `idx-${i}`,
        srcIdx: Number.isFinite(p.index) ? p.index : i,
        title: typeof p.title === "string" ? p.title : `Slide ${i + 1}`,
        visible: p.visible !== false,
        objectKey: p.objectKey || "",
      }));
      const next = {
        slides,
        originalKeys: new Set(slides.map((s) => s.objectKey).filter(Boolean)),
        rev: Date.now(),
        dirty: false,
      };
      setSlidesDrafts((prev) => ({ ...prev, [lessonId]: { ...next } }));
      setSlidesState({ lessonId, ...next });
      return slides.length;
    } catch (e) {
      console.error("loadLessonSlides", e);
      setErrorMsg({ show: true, text: "Failed to load slides." });
      const empty = {
        slides: [],
        originalKeys: new Set(),
        rev: Date.now(),
        dirty: false,
      };
      setSlidesDrafts((prev) => ({ ...prev, [lessonId]: { ...empty } }));
      setSlidesState({ lessonId, ...empty });
      return 0;
    } finally {
      setSlidesBusy(false);
    }
  }

  function slides_onTitleChange(id, val) {
    setSlidesState((s) => {
      const slides = s.slides.map((x) =>
        x.id === id ? { ...x, title: val } : x
      );
      const next = { ...s, slides, dirty: true };
      setSlidesDrafts((prev) => ({
        ...prev,
        [s.lessonId]: {
          slides,
          originalKeys: s.originalKeys,
          rev: next.rev,
          dirty: true,
        },
      }));
      return next;
    });
  }
  function slides_onVisibilityChange(id, v) {
    setSlidesState((s) => {
      const slides = s.slides.map((x) =>
        x.id === id ? { ...x, visible: v } : x
      );
      const next = { ...s, slides, rev: Date.now(), dirty: true };
      setSlidesDrafts((prev) => ({
        ...prev,
        [s.lessonId]: {
          slides,
          originalKeys: s.originalKeys,
          rev: next.rev,
          dirty: true,
        },
      }));
      return next;
    });
  }
  function slides_onDelete(id) {
    setSlidesState((s) => {
      const slides = s.slides.filter((x) => x.id !== id);
      const next = { ...s, slides, rev: Date.now(), dirty: true };
      setSlidesDrafts((prev) => ({
        ...prev,
        [s.lessonId]: {
          slides,
          originalKeys: s.originalKeys,
          rev: next.rev,
          dirty: true,
        },
      }));
      return next;
    });
  }
  function slides_onReorder(from, to) {
    setSlidesState((s) => {
      const arr = [...s.slides];
      const [it] = arr.splice(from, 1);
      arr.splice(to, 0, it);
      const next = { ...s, slides: arr, rev: Date.now(), dirty: true };
      setSlidesDrafts((prev) => ({
        ...prev,
        [s.lessonId]: {
          slides: arr,
          originalKeys: s.originalKeys,
          rev: next.rev,
          dirty: true,
        },
      }));
      return next;
    });
  }

  // ---- Conversion status (optional endpoint). Safe if 404. ----
  const fetchConversionStatus = async (lessonId) => {
    try {
      const { data } = await axios.get(
        `${API_BASE}/api/media/lesson/${lessonId}/convertStatus`
      );
      setConversionStatus({
        state: data?.status || "processing",
        progress:
          typeof data?.progress === "number"
            ? Math.max(0, Math.min(100, data.progress))
            : null,
        message: data?.message || "",
      });
    } catch {
      setConversionStatus((s) =>
        s.state === "idle"
          ? { state: "processing", progress: null, message: "" }
          : s
      );
    }
  };

  const startSlidesPolling = async (lessonId) => {
    setConversionStatus({ state: "processing", progress: null, message: "" });
    pollTriesRef.current = 0;
    lastLessonPolledRef.current = lessonId;

    if (pollTimerRef.current) clearTimeout(pollTimerRef.current);

    const tick = async () => {
      if (
        !lastLessonPolledRef.current ||
        lastLessonPolledRef.current !== lessonId
      )
        return;

      pollTriesRef.current += 1;

      fetchConversionStatus(lessonId).catch(() => {});

      const count = await loadLessonSlides(lessonId, { preferCache: false });
      if (count > 0) {
        setConversionStatus({ state: "done", progress: 100, message: "" });
        lastLessonPolledRef.current = null;
        return;
      }

      const delays = [2000, 2000, 3000, 5000, 8000];
      const d = delays[Math.min(delays.length - 1, pollTriesRef.current - 1)];
      if (pollTriesRef.current >= 20) {
        setConversionStatus({
          state: "error",
          progress: null,
          message: "Still converting in the background.",
        });
        lastLessonPolledRef.current = null;
        return;
      }
      pollTimerRef.current = setTimeout(tick, d);
    };

    tick();
  };

  useEffect(() => {
    const l = selectedLessonForUpload?.lesson;
    if (!l) return;
    const k = (l?.media?.kind || l?._localKind || "").toLowerCase();
    const isId = /^[a-f0-9]{24}$/i.test(String(l._id || ""));
    if (
      (k === "ppt" || k === "pptx") &&
      isId &&
      slidesState.lessonId !== l._id
    ) {
      (async () => {
        const count = await loadLessonSlides(l._id, { preferCache: true });
        if (count === 0) {
          startSlidesPolling(l._id);
        } else {
          setConversionStatus({ state: "done", progress: 100, message: "" });
        }
      })();
    }
    return () => {
      if (pollTimerRef.current) clearTimeout(pollTimerRef.current);
      lastLessonPolledRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedLessonForUpload?.lesson?._id]);

  // ---------- SAVE ----------
  const handleSaveCourse = async () => {
    try {
      // 1) Deletes first
      for (const lessonId of pendingDeleteLessons) {
        const isObjectId = /^[a-f0-9]{24}$/i.test(String(lessonId || ""));
        if (isObjectId)
          await axios.delete(`${API_BASE}/api/course/lessons/${lessonId}`);
      }
      for (const moduleId of pendingDeleteModules) {
        await axios.delete(`${API_BASE}/api/course/modules/${moduleId}`);
      }

      // 2) Commit inline edits for existing modules/lessons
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
          if (!/^[a-f0-9]{24}$/i.test(idStr)) continue;
          await axios.put(`${API_BASE}/api/course/lessons/${l._id}`, {
            title: l.title,
          });
        }
      }

      // 3) Update course header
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

      // --- 4) Create NEW modules/lessons and build a draft→real lesson map ---
      const uploadIfAny = async (maybeFile) =>
        maybeFile ? await uploadToServer(maybeFile) : null;
      const draftLessonIdToRealId = {};

      // 4.a Draft modules
      for (const d of draftModules) {
        await axios.post(`${API_BASE}/api/course/${id}/modules`, {
          title: d.title,
        });

        const latest = (await axios.get(`${API_BASE}/api/course/${id}`)).data;
        const created = (latest?.modules || []).find(
          (m) =>
            String(m.title || "")
              .trim()
              .toLowerCase() === d.title.trim().toLowerCase()
        );
        if (!created) continue;

        const allDraftLessons = [
          ...(d.lessons || []),
          ...(draftLessonsByModule[d._id] || []),
        ];
        const seen = new Set();
        const uniqueLessons = [];
        for (const l of allDraftLessons) {
          const key = String(l.title || "")
            .trim()
            .toLowerCase();
          if (!key || seen.has(key)) continue;
          seen.add(key);
          uniqueLessons.push(l);
        }

        for (const l of uniqueLessons) {
          const fileMeta = await uploadIfAny(l.file);
          await axios.post(
            `${API_BASE}/api/course/modules/${created._id}/lessons`,
            fileMeta
              ? { title: l.title.trim(), file: fileMeta }
              : { title: l.title.trim() }
          );

          const latest2 = (await axios.get(`${API_BASE}/api/course/${id}`))
            .data;
          const createdModuleNow = (latest2?.modules || []).find(
            (m) => String(m._id) === String(created._id)
          );
          const createdLesson = (createdModuleNow?.lessons || []).find(
            (x) =>
              String(x.title || "")
                .trim()
                .toLowerCase() === l.title.trim().toLowerCase()
          );
          if (createdLesson?._id) {
            draftLessonIdToRealId[l._id] = createdLesson._id;
          }
        }
      }

      // 4.b Draft lessons under existing modules (safe, no dupes)
      const isObjectId = (v) => /^[a-f0-9]{24}$/i.test(String(v || ""));
      for (const [modId, drafts] of Object.entries(draftLessonsByModule)) {
        const belongsToDraftModule = draftModules.some((m) => m._id === modId);
        if (belongsToDraftModule) continue; // handled in 4.a

        // Only true drafts (not persisted)
        const onlyDrafts = (drafts || []).filter(
          (l) => !!l?.isDraft || !isObjectId(l?._id)
        );
        if (onlyDrafts.length === 0) continue;

        // Fetch latest to know what's already there
        const latest = (await axios.get(`${API_BASE}/api/course/${id}`)).data;
        const mod = (latest?.modules || []).find(
          (m) => String(m._id) === String(modId)
        );
        const existingTitles = new Set(
          (mod?.lessons || []).map((x) =>
            String(x.title || "")
              .trim()
              .toLowerCase()
          )
        );

        for (const l of onlyDrafts) {
          const title = (l?.title || "").trim();
          if (!title) continue;
          const norm = title.toLowerCase();
          if (existingTitles.has(norm)) {
            // Skip: already present
            continue;
          }
          const fileMeta = await uploadIfAny(l.file);
          await axios.post(
            `${API_BASE}/api/course/modules/${modId}/lessons`,
            fileMeta ? { title, file: fileMeta } : { title }
          );
          existingTitles.add(norm);

          // Map draft id → real id (re-fetch module once is fine here)
          const latest2 = (await axios.get(`${API_BASE}/api/course/${id}`))
            .data;
          const mod2 = (latest2?.modules || []).find(
            (m) => String(m._id) === String(modId)
          );
          const createdLesson = (mod2?.lessons || []).find(
            (x) =>
              String(x.title || "")
                .trim()
                .toLowerCase() === norm
          );
          if (createdLesson?._id) {
            draftLessonIdToRealId[l._id] = createdLesson._id;
          }
        }
      }

      // 4.c ✅ REPLACE MEDIA for existing (persisted) lessons that have a NEW file attached
      //     (avoids duplicate-title errors; uses new PUT /api/course/lessons/:id/media)
      for (const m of course?.modules || []) {
        for (const l of m.lessons || []) {
          const isPersisted = /^[a-f0-9]{24}$/i.test(String(l._id || ""));
          if (!isPersisted) continue;
          if (typeof File !== "undefined" && l.file instanceof File) {
            try {
              const fileMeta = await uploadToServer(l.file);
              if (fileMeta?.fileName && fileMeta?.mime) {
                await axios.put(
                  `${API_BASE}/api/course/lessons/${l._id}/media`,
                  { file: fileMeta }
                );
                // If it's PPT/PPTX, backend already triggers conversion; slides will refresh on reopen/poll.
              }
            } catch (e) {
              console.error("replaceLessonMedia failed:", l._id, e);
              setErrorMsg({
                show: true,
                text:
                  e?.response?.data?.message ||
                  `Failed to update media for "${l.title}"`,
              });
            }
          }
        }
      }

      // --- 5) Persist manual content (images + text) ---
      // 5.a Existing lesson currently open
      if (
        selectedLessonForUpload?.lesson?._id &&
        !selectedLessonForUpload.lesson.isDraft
      ) {
        try {
          const ready = (
            await Promise.all(
              savedItems.map((it, idx) => materializeSavedItem(it, idx))
            )
          ).filter(Boolean);
          await axios.put(
            `${API_BASE}/api/course/lessons/${selectedLessonForUpload.lesson._id}/content`,
            { savedItems: ready }
          );
        } catch (err) {
          console.error("Failed to update existing lesson savedItems:", err);
          setErrorMsg({
            show: true,
            text:
              err?.response?.data?.message || "Failed to save lesson content",
          });
        }
      }

      // 5.b Any draft lessons with cached content → now save to their real IDs
      const draftIdsWithContent = Object.keys(draftContentByLesson).filter(
        (k) => (draftContentByLesson[k] || []).length > 0
      );
      for (const draftId of draftIdsWithContent) {
        const realId = draftLessonIdToRealId[draftId];
        if (!realId) continue;
        const items = draftContentByLesson[draftId] || [];
        const ready = (
          await Promise.all(items.map((it, i) => materializeSavedItem(it, i)))
        ).filter(Boolean);
        try {
          await axios.put(`${API_BASE}/api/course/lessons/${realId}/content`, {
            savedItems: ready,
          });
        } catch (err) {
          console.error(
            "Failed to persist draft lesson content:",
            draftId,
            "→",
            realId,
            err
          );
        }
      }

      // 5.c Persist cached manual content for *persisted* lessons (non-drafts)
      for (const [lessonId, items] of Object.entries(draftContentByLesson)) {
        const isPersistedId = /^[a-f0-9]{24}$/i.test(lessonId);
        if (!isPersistedId) continue;

        try {
          const ready = (
            await Promise.all(
              (items || []).map((it, idx) => materializeSavedItem(it, idx))
            )
          ).filter(Boolean);
          // IMPORTANT: send even if empty to persist deletions
          await axios.put(
            `${API_BASE}/api/course/lessons/${lessonId}/content`,
            {
              savedItems: ready,
            }
          );
        } catch (err) {
          console.error(
            "Failed to persist cached manual content for persisted lesson:",
            lessonId,
            err
          );
        }
      }

      // 6) Persist slide edits
      for (const [lessonId, draft] of Object.entries(slidesDrafts)) {
        if (!draft?.dirty) continue;
        const currentKeys = new Set(
          draft.slides.map((s) => s.objectKey).filter(Boolean)
        );
        const removed = [...draft.originalKeys].filter(
          (k) => k && !currentKeys.has(k)
        );
        for (const key of removed) {
          try {
            await axios.delete(
              `${API_BASE}/api/media/${encodeURIComponent(key)}`
            );
          } catch (e) {
            console.warn(
              "Failed to delete slide object:",
              key,
              e?.response?.data?.message || e.message
            );
          }
        }
        const pages = draft.slides.map((s, i) => ({
          index: i,
          title: s.title || `Slide ${i + 1}`,
          visible: s.visible !== false,
          objectKey: s.objectKey,
        }));
        await axios.put(`${API_BASE}/api/course/lessons/${lessonId}/pages`, {
          pages,
        });
      }

      // 7) Refresh & clear drafts/edits
      const latestCourse = await fetchCourse();

      // after latestCourse fetched and setCourse()
      if (selectedLessonForUpload?.lesson?._id) {
        const openLessonId = String(selectedLessonForUpload.lesson._id);
        let refreshedLesson = null;
        for (const m of latestCourse.modules || []) {
          const found = (m.lessons || []).find(
            (l) => String(l._id) === openLessonId
          );
          if (found) {
            refreshedLesson = { ...found };
            break;
          }
        }
        if (refreshedLesson) {
          const items = (refreshedLesson.savedItems || []).map((it) => {
            if (it?.type === "image" && typeof it.imageUrl === "string") {
              const parts = String(it.imageUrl).split("/");
              const key = decodeURIComponent(parts[parts.length - 1] || "");
              return {
                ...it,
                imageUrl: `${API_BASE}/api/media/image/${encodeURIComponent(
                  key
                )}`,
              };
            }
            return it;
          });
          setSelectedLessonForUpload({
            lesson: { ...refreshedLesson },
            moduleId: selectedModule?._id || null,
          });
          setSavedItems(items);
          savedItemsBaselineRef.current[openLessonId] =
            makeSavedItemsSnapshot(items);
          markLessonDirty(openLessonId, false);
        } else {
          setSelectedLessonForUpload(null);
        }
      }

      setDraftModules([]);
      setDraftLessonsByModule({});
      setModulesInEdit({});
      setLessonsInEdit({});
      setPendingDeleteModules([]);
      setPendingDeleteLessons([]);
      lessonEditOriginalTitleRef.current = {};

      setDraftContentByLesson({});

      if (selectedModule?._id) {
        const refreshed = latestCourse.modules.find(
          (m) => m._id === selectedModule._id
        );
        setSelectedModule(refreshed || null);
      }

      setSlidesDrafts((prev) => {
        const n = { ...prev };
        for (const k of Object.keys(n)) {
          const ok = new Set(
            n[k].slides.map((s) => s.objectKey).filter(Boolean)
          );
          n[k] = { ...n[k], dirty: false, originalKeys: ok };
        }
        return n;
      });
      if (slidesState.lessonId && slidesDrafts[slidesState.lessonId]) {
        const cached = slidesDrafts[slidesState.lessonId];
        setSlidesState({
          lessonId: slidesState.lessonId,
          ...cached,
          rev: Date.now(),
          dirty: false,
        });
      }

      setHasChanges(false);
      contentDirtyLessonsRef.current.clear();
      setContentDirtyCount(0);
      savedItemsBaselineRef.current = {};
      setSuccessMsg({ show: true, text: "Course saved successfully!" });
    } catch (err) {
      console.error("Save failed:", err?.response?.data || err);
      setErrorMsg({
        show: true,
        text: err?.response?.data?.message || "Failed to save course",
      });
    }
  };

  // Preview Course - auto-save before navigation
  const handlePreviewCourse = async () => {
    try {
      if (hasChanges) {
        console.log("Auto-saving changes before preview...");
        await handleSaveCourse();
        setTimeout(() => {
          console.log("Navigate to preview course:", id);
          navigate(`/previewCourse?id=${id}`);
        }, 100);
      } else {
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
    } catch (err) {
      console.error("Error deleting course:", err);
    } finally {
      navigate(-1);
    }
  };

  const handleGroupClick = (groupId) => {
    setSelectedGroups((s) =>
      s.includes(groupId) ? s.filter((g) => g !== groupId) : [...s, groupId]
    );
  };

  const handleModuleClick = (module) => {
    // NEW: stash content from any open lesson before switching modules
    stashOpenLessonContent();

    const editedModule = {
      ...module,
      title: modulesInEdit[module._id] ?? module.title,
      lessons: (module.lessons || []).map((l) => ({
        ...l,
        title: lessonsInEdit[l._id] ?? l.title,
      })),
    };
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
      return;
    }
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
      cancelModuleEdit(moduleId, isDraft);
      return;
    }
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
    setModulesInEdit((p) => {
      const n = { ...p };
      delete n[moduleId];
      return n;
    });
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
    setModulesInEdit((p) => {
      const n = { ...p };
      delete n[moduleId];
      return n;
    });
    delete editOriginalTitleRef.current[moduleId];
  };

  const handleAddLesson = () => {
    if (selectedModule) setShowAddLesson(true);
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
      targetInput?.focus();
      targetInput?.setSelectionRange(
        targetInput.value.length,
        targetInput.value.length
      );
    }, 0);
  };

  const commitLessonTitle = (lessonId, isDraft) => {
    const newTitle = (lessonsInEdit[lessonId] || "").trim();
    if (!newTitle) {
      cancelLessonEdit(lessonId, isDraft);
      return;
    }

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
        for (const k of Object.keys(next))
          next[k] = next[k].map((l) =>
            l._id === lessonId ? { ...l, title: newTitle } : l
          );
        return next;
      });
    } else {
      setCourse((prev) => ({
        ...prev,
        modules: (prev.modules || []).map((m) => ({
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

    setLessonsInEdit((p) => {
      const n = { ...p };
      delete n[lessonId];
      return n;
    });
  };

  const cancelLessonEdit = (lessonId, isDraft) => {
    const original = lessonEditOriginalTitleRef.current[lessonId];
    if (!original) {
      setLessonsInEdit((p) => {
        const n = { ...p };
        delete n[lessonId];
        return n;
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
        for (const k of Object.keys(next))
          next[k] = next[k].map((l) =>
            l._id === lessonId ? { ...l, title: original } : l
          );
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
    setLessonsInEdit((p) => {
      const n = { ...p };
      delete n[lessonId];
      return n;
    });
  };

  const handleCancelInline = () => {
    // NEW: stash for both draft & persisted lessons
    stashOpenLessonContent();

    if (selectedLessonForUpload?.lesson?._localUrl) {
      try {
        URL.revokeObjectURL(selectedLessonForUpload.lesson._localUrl);
      } catch {}
    }
    setSelectedModule(null);
    setShowCourseTitleDelete(false);
    setCourseTitleInEdit(false);
    setSelectedLessonForUpload(null);

    if (pollTimerRef.current) clearTimeout(pollTimerRef.current);
    lastLessonPolledRef.current = null;
    setConversionStatus({ state: "idle", progress: null, message: "" });
  };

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
      input?.focus();
      input?.setSelectionRange(input.value.length, input.value.length);
    }, 0);
  };
  const handleCourseTitleAreaClick = () => {
    if (!courseTitleInEdit) setShowCourseTitleDelete(true);
  };
  const commitCourseTitleEdit = () => {
    const newTitle = courseTitle.trim();
    if (!newTitle) {
      cancelCourseTitleEdit();
    } else {
      setCourseTitleInEdit(false);
      setShowCourseTitleDelete(false);
    }
  };
  const cancelCourseTitleEdit = () => {
    setCourseTitle(originalCourseTitle);
    setCourseTitleInEdit(false);
    setShowCourseTitleDelete(false);
  };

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
    if (currentModules.length !== originalModules.length)
      moduleTitlesChanged = true;
    else {
      for (const m of currentModules) {
        const o = originalModules.find((x) => x._id === m._id);
        if (o && o.title !== m.title) {
          moduleTitlesChanged = true;
          break;
        }
      }
    }

    let lessonTitlesChanged = false;
    for (const m of currentModules) {
      const o = originalModules.find((x) => x._id === m._id);
      if (!o) {
        lessonTitlesChanged = true;
        break;
      }
      if ((m.lessons || []).length !== (o.lessons || []).length) {
        lessonTitlesChanged = true;
        break;
      }
      for (const l of m.lessons || []) {
        const ol = (o.lessons || []).find((x) => x._id === l._id);
        if (ol && ol.title !== l.title) {
          lessonTitlesChanged = true;
          break;
        }
      }
      if (lessonTitlesChanged) break;
    }

    const slidesEdited =
      slidesState.dirty || Object.values(slidesDrafts).some((d) => d?.dirty);

    const manualContentEdited = contentDirtyCount > 0 || slidesEdited;

    // --- CHANGE #1: Detect newly attached files or local previews as unsaved changes ---
    const hasNewFiles =
      (course?.modules || []).some((m) =>
        (m.lessons || []).some(
          (l) =>
            (typeof File !== "undefined" && l.file instanceof File) ||
            !!l._localUrl
        )
      ) ||
      Object.values(draftLessonsByModule).some((list) =>
        list.some(
          (l) =>
            (typeof File !== "undefined" && l.file instanceof File) ||
            !!l._localUrl
        )
      ) ||
      draftModules.some((m) =>
        (m.lessons || []).some(
          (l) =>
            (typeof File !== "undefined" && l.file instanceof File) ||
            !!l._localUrl
        )
      );

    return (
      titleChanged ||
      groupsChanged ||
      hasInlineEdits ||
      hasDrafts ||
      hasPendingModuleDeletes ||
      hasPendingLessonDeletes ||
      moduleTitlesChanged ||
      lessonTitlesChanged ||
      slidesEdited ||
      manualContentEdited ||
      hasNewFiles // <-- include new files as a trigger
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
    slidesState.dirty,
    slidesDrafts,
    savedItems,
    showTextInput,
    textInputValue,
    draftContentByLesson,
  ]);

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

  const navigationConfirmedRef = useRef(false);
  const isNavigatingRef = useRef(false);
  useEffect(() => {
    const originalPushState = window.history.pushState;
    const originalReplaceState = window.history.replaceState;

    const intercept = (orig) =>
      function (...args) {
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
        return orig.apply(this, args);
      };

    window.history.pushState = intercept(originalPushState);
    window.history.replaceState = intercept(originalReplaceState);

    const handlePopState = () => {
      if (
        hasChanges &&
        !navigationConfirmedRef.current &&
        !isNavigatingRef.current
      ) {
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

  const allModules = [...(course?.modules || []), ...draftModules];

  // ---------- Media preview ----------
  const renderLessonMedia = (lesson) => {
    // Always prefer local preview if present (even when server media exists)
    if (lesson?._localUrl) {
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
            <em>Inline PPT/PPTX preview isn’t supported before save.</em>
            <div style={{ marginTop: 8 }}>
              <a className="btn" href={lesson._localUrl} download>
                Download
              </a>
            </div>
          </div>
        );
      }
    }

    const kind = lesson?.media?.kind;
    if (!lesson.media?.objectKey) {
      return (
        <div className="media-placeholder">
          <em>No media uploaded for this lesson.</em>
        </div>
      );
    }

    if (kind === "pdf") {
      const src = `${API_BASE}/api/media/lesson/${lesson._id}/stream`;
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
      const src = `${API_BASE}/api/media/lesson/${lesson._id}/stream`;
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
      const isThisLessonLoaded = slidesState.lessonId === lesson._id;
      return (
        <div className="ppt-editor-wrap">
          {!isThisLessonLoaded && (
            <div className="media-placeholder" style={{ marginTop: 12 }}>
              <em>Loading slides…</em>
            </div>
          )}
          {isThisLessonLoaded && (
            <LessonSlidesManager
              kind={kind}
              lessonId={lesson._id}
              slides={slidesState.slides.map((s) => ({
                ...s,
                _rev: slidesState.rev,
              }))}
              onTitleChange={slides_onTitleChange}
              onVisibilityChange={slides_onVisibilityChange}
              onDelete={slides_onDelete}
              onReorder={slides_onReorder}
              conversionStatus={conversionStatus}
              onRetryConversionCheck={async () => {
                if (!slidesState.lessonId) return;
                const count = await loadLessonSlides(slidesState.lessonId, {
                  preferCache: false,
                });
                if (count === 0) startSlidesPolling(slidesState.lessonId);
                else
                  setConversionStatus({
                    state: "done",
                    progress: 100,
                    message: "",
                  });
              }}
            />
          )}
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

        {/* Save / Title */}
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
                className={`save-course-btn-cie ${
                  !hasChanges ? "disabled" : ""
                }`}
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

        {/* Confirm dialogs */}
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

        {/* Delete course confirm */}
        {showDeleteCourseConfirm && (
          <div className="confirm-overlay">
            <div className="confirm-modal">
              <h3 className="confirm-title">
                <span className="confirm-icon" aria-hidden>
                  <span className="material-symbols-outlined">warning</span>
                </span>
                Delete Course?
              </h3>
              <p>
                This will delete the course and all its modules and lessons.
                This action cannot be undone.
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
                  onClick={handleDeleteCourse}
                >
                  Delete
                </button>
              </div>
            </div>
          </div>
        )}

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
                        const n = { ...prev };
                        delete n[selectedModule._id];
                        return n;
                      });
                      setDraftContentByLesson((prev) => {
                        const n = { ...prev };
                        (selectedModule.lessons || []).forEach(
                          (l) => delete n[l._id]
                        );
                        return n;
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
                        const n = { ...prev };
                        delete n[selectedModule._id];
                        return n;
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
                <strong>{selectedLessonForDeletion?.lesson?.title}</strong>?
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
                    const isObjectId = /^[a-f0-9]{24}$/i.test(
                      String(lesson._id || "")
                    );
                    if (lesson.isDraft || !isObjectId) {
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
                      setDraftLessonsByModule((prev) => {
                        const n = { ...prev };
                        if (n[moduleId])
                          n[moduleId] = n[moduleId].filter(
                            (l) => l._id !== lesson._id
                          );
                        return n;
                      });
                      setDraftContentByLesson((prev) => {
                        const n = { ...prev };
                        delete n[lesson._id];
                        return n;
                      });
                    } else {
                      setPendingDeleteLessons((prev) => [
                        ...prev,
                        String(lesson._id),
                      ]);
                      setCourse((prev) => ({
                        ...prev,
                        modules: (prev.modules || []).map((m) =>
                          m._id === moduleId
                            ? {
                                ...m,
                                lessons: (m.lessons || []).filter(
                                  (l) => String(l._id) !== String(lesson._id)
                                ),
                              }
                            : m
                        ),
                      }));
                    }
                    setSelectedModule((prev) =>
                      prev
                        ? {
                            ...prev,
                            lessons: (prev.lessons || []).filter(
                              (l) => String(l._id) !== String(lesson._id)
                            ),
                          }
                        : prev
                    );
                    setSelectedLessonForUpload(null);

                    // Drop slide drafts for this lesson
                    setSlidesDrafts((prev) => {
                      const n = { ...prev };
                      delete n[String(lesson._id)];
                      return n;
                    });
                    if (slidesState.lessonId === String(lesson._id)) {
                      setSlidesState({
                        lessonId: null,
                        slides: [],
                        originalKeys: new Set(),
                        rev: Date.now(),
                        dirty: false,
                      });
                    }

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

        {/* Access Groups */}
        <div className="access-groups-section-cie">
          <h2 className="section-header-cie">Student Access Groups</h2>
          <div className="groups-tags-container-cie">
            {groups
              .filter((g) => selectedGroups.includes(g._id))
              .map((g) => (
                <div
                  key={g._id}
                  className="group-tag-cie selected"
                  onClick={() => handleGroupClick(g._id)}
                >
                  {g.name}
                </div>
              ))}
            <div className="group-search-cie">
              <Select
                options={groups
                  .filter((g) => !selectedGroups.includes(g._id))
                  .map((g) => ({ value: g._id, label: g.name }))}
                onChange={(selected) => {
                  if (selected && !selectedGroups.includes(selected.value))
                    setSelectedGroups((s) => [...s, selected.value]);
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
                          // NEW: stash current manual content when leaving lesson view
                          stashOpenLessonContent();

                          if (selectedLessonForUpload?.lesson?._localUrl) {
                            try {
                              URL.revokeObjectURL(
                                selectedLessonForUpload.lesson._localUrl
                              );
                            } catch {}
                          }
                          setSelectedLessonForUpload(null);

                          if (pollTimerRef.current)
                            clearTimeout(pollTimerRef.current);
                          lastLessonPolledRef.current = null;
                          setConversionStatus({
                            state: "idle",
                            progress: null,
                            message: "",
                          });
                        }}
                      >
                        Back to Lessons
                      </button>
                    </div>

                    <div style={{ marginTop: 16 }}>
                      {selectedLessonForUpload.lesson?.media?.objectKey ||
                      selectedLessonForUpload.lesson?._localUrl ? (
                        renderLessonMedia(selectedLessonForUpload.lesson)
                      ) : (
                        <>
                          {/* --- Upload File small button (blue) --- */}
                          {!selectedLessonForUpload.lesson?.media &&
                            (!savedItems || savedItems.length === 0) && (
                              <div
                                className=""
                                style={{
                                  textAlign: "center",
                                  alignItems: "center",
                                  marginBottom: 20,
                                }}
                              >
                                <button
                                  className="upload-file-btn-cie active"
                                  onClick={() => setShowUploadFileModal(true)}
                                >
                                  <span className="material-symbols-outlined">
                                    upload_file
                                  </span>
                                  Upload File
                                </button>
                              </div>
                            )}

                          {/* --- Existing Upload Image/Text Section --- */}
                          <UploadLessonInText
                            onUploadImage={(file) => {
                              const localUrl = URL.createObjectURL(file);
                              setSavedItems((prev) => {
                                const next = [
                                  ...prev,
                                  {
                                    type: "image",
                                    file,
                                    imageUrl: localUrl, // local preview only
                                    content: file.name,
                                    order: prev.length,
                                  },
                                ];
                                setDraftContentByLesson((m) => ({
                                  ...m,
                                  [selectedLessonForUpload.lesson._id]: next,
                                }));
                                markLessonDirty(
                                  selectedLessonForUpload?.lesson?._id,
                                  true
                                );
                                return next;
                              });
                              setHasChanges(true);
                            }}
                            onAddContext={() => setShowTextInput(true)}
                            showTextInput={showTextInput}
                            textValue={textInputValue}
                            onTextChange={setTextInputValue}
                            savedItems={savedItems}
                            onDeleteSavedItem={(index) => {
                              setSavedItems((prev) => {
                                const next = prev.filter((_, i) => i !== index);
                                setDraftContentByLesson((m) => ({
                                  ...m,
                                  [selectedLessonForUpload.lesson._id]: next,
                                }));
                                markLessonDirty(
                                  selectedLessonForUpload?.lesson?._id,
                                  true
                                );
                                return next;
                              });
                              setHasChanges(true);
                            }}
                            onReorderSavedItems={(dragIndex, dropIndex) => {
                              setSavedItems((prev) => {
                                const arr = [...prev];
                                const item = arr[dragIndex];
                                arr.splice(dragIndex, 1);
                                arr.splice(dropIndex, 0, item);
                                const next = arr.map((it, i) => ({
                                  ...it,
                                  order: i,
                                }));
                                setDraftContentByLesson((m) => ({
                                  ...m,
                                  [selectedLessonForUpload.lesson._id]: next,
                                }));
                                markLessonDirty(
                                  selectedLessonForUpload?.lesson?._id,
                                  true
                                );
                                return next;
                              });
                              setHasChanges(true);
                            }}
                            onTextSave={() => {
                              const text = (textInputValue || "").trim();
                              if (text) {
                                setSavedItems((prev) => {
                                  const next = [
                                    ...prev,
                                    {
                                      type: "text",
                                      content: text,
                                      order: prev.length,
                                    },
                                  ];
                                  setDraftContentByLesson((m) => ({
                                    ...m,
                                    [selectedLessonForUpload.lesson._id]: next,
                                  }));
                                  markLessonDirty(
                                    selectedLessonForUpload?.lesson?._id,
                                    true
                                  );
                                  return next;
                                });
                                setHasChanges(true);
                              }
                              setShowTextInput(false);
                              setTextInputValue("");
                            }}
                            onTextCancel={() => {
                              setShowTextInput(false);
                              setTextInputValue("");
                            }}
                          />
                        </>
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
                                onBlur={() =>
                                  commitLessonTitle(lesson._id, lesson.isDraft)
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
                                  cancelLessonEdit(lesson._id, lesson.isDraft);
                                }}
                                onMouseDown={(e) => e.preventDefault()}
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
                                  if (
                                    selectedLessonForUpload?.lesson?._localUrl
                                  ) {
                                    try {
                                      URL.revokeObjectURL(
                                        selectedLessonForUpload.lesson._localUrl
                                      );
                                    } catch {}
                                  }
                                  // make temp URL for local drafts
                                  let localUrl = null,
                                    localKind = null;
                                  const f = lesson.file;
                                  if (
                                    !lesson?.media?.objectKey &&
                                    typeof File !== "undefined" &&
                                    f instanceof File
                                  ) {
                                    try {
                                      localUrl = URL.createObjectURL(f);
                                    } catch {}
                                    const name = (f.name || "").toLowerCase();
                                    if (name.endsWith(".pdf"))
                                      localKind = "pdf";
                                    else if (name.endsWith(".mp4"))
                                      localKind = "mp4";
                                    else if (name.endsWith(".ppt"))
                                      localKind = "ppt";
                                    else if (name.endsWith(".pptx"))
                                      localKind = "pptx";
                                  }

                                  setSelectedLessonForUpload({
                                    lesson: {
                                      ...lesson,
                                      _localUrl: localUrl,
                                      _localKind: localKind,
                                    },
                                    moduleId: selectedModule._id,
                                  });

                                  const k = (
                                    lesson?.media?.kind ||
                                    localKind ||
                                    ""
                                  ).toLowerCase();
                                  if (
                                    (k === "ppt" || k === "pptx") &&
                                    /^[a-f0-9]{24}$/i.test(
                                      String(lesson._id || "")
                                    )
                                  ) {
                                    (async () => {
                                      const count = await loadLessonSlides(
                                        lesson._id,
                                        { preferCache: true }
                                      );
                                      if (count === 0)
                                        startSlidesPolling(lesson._id);
                                      else
                                        setConversionStatus({
                                          state: "done",
                                          progress: 100,
                                          message: "",
                                        });
                                    })();
                                  } else {
                                    setConversionStatus({
                                      state: "idle",
                                      progress: null,
                                      message: "",
                                    });
                                  }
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
                                targetInput?.focus();
                                targetInput?.setSelectionRange(
                                  targetInput.value.length,
                                  targetInput.value.length
                                );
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

        {/* ---------- POPUPS ---------- */}

        <AddModule
          visible={showAddModule}
          existingTitles={[
            ...(course?.modules || []).map((m) => m.title),
            ...draftModules.map((m) => m.title),
          ]}
          onClose={() => setShowAddModule(false)}
          onAddDraft={({ title, lessonTitle, file }) => {
            const newModuleId = `draftM-${Date.now()}-${Math.random()
              .toString(36)
              .slice(2, 7)}`;
            const initialLessons = [];
            if ((lessonTitle && lessonTitle.trim()) || file) {
              const draftLessonId = `draftL-${Date.now()}-${Math.random()
                .toString(36)
                .slice(2, 7)}`;
              initialLessons.push({
                _id: draftLessonId,
                title:
                  (lessonTitle || "").trim() ||
                  (file?.name ? file.name : "New Lesson"),
                isDraft: true,
                file: file || null,
              });
              setDraftLessonsByModule((prev) => ({
                ...prev,
                [newModuleId]: [
                  ...(prev[newModuleId] || []),
                  initialLessons[0],
                ],
              }));
            }
            setDraftModules((prev) => [
              ...prev,
              {
                _id: newModuleId,
                title,
                isDraft: true,
                lessons: initialLessons,
              },
            ]);
            setShowAddModule(false);
            setHasChanges(true);
            setSuccessMsg({ show: true, text: "Module added (draft)" });
          }}
        />

        <AddLesson
          visible={showAddLesson}
          prefilledTitle={selectedLessonForUpload?.lesson?.title || ""}
          disableTitleEdit={!!selectedLessonForUpload?.lesson?.title}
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

            setDraftLessonsByModule((prev) => ({
              ...prev,
              [selectedModule._id]: [
                ...(prev[selectedModule._id] || []),
                newLesson,
              ],
            }));

            setSelectedModule((prev) =>
              prev
                ? { ...prev, lessons: [...(prev.lessons || []), newLesson] }
                : prev
            );

            if (!selectedModule.isDraft) {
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

        <UploadFileModal
          visible={showUploadFileModal}
          lessonTitle={selectedLessonForUpload?.lesson?.title || ""}
          onClose={() => setShowUploadFileModal(false)}
          onUpload={async ({ file, _willConvertSlides }) => {
            if (!selectedModule || !selectedLessonForUpload) return;

            const lessonId = selectedLessonForUpload.lesson._id;

            // build local blob preview + keep existing isDraft flag
            const prevLocalUrl = selectedLessonForUpload.lesson._localUrl;
            if (prevLocalUrl) {
              try {
                URL.revokeObjectURL(prevLocalUrl);
              } catch {}
            }
            const localUrl = URL.createObjectURL(file);
            const lower = (file?.name || "").toLowerCase();
            const localKind = lower.endsWith(".pdf")
              ? "pdf"
              : lower.endsWith(".mp4")
              ? "mp4"
              : lower.endsWith(".ppt")
              ? "ppt"
              : lower.endsWith(".pptx")
              ? "pptx"
              : "";

            const updatedLesson = {
              ...selectedLessonForUpload.lesson,
              file,
              _localUrl: localUrl, // << instant preview
              _localKind: localKind,
              _willConvertSlides,
              isDraft: !!selectedLessonForUpload.lesson.isDraft,
              title: selectedLessonForUpload.lesson.title || file.name,
            };

            const isObjectId = (v) => /^[a-f0-9]{24}$/i.test(String(v || ""));
            const isDraftLesson =
              !!selectedLessonForUpload.lesson.isDraft || !isObjectId(lessonId);
            if (isDraftLesson) {
              setDraftLessonsByModule((prev) => ({
                ...prev,
                [selectedModule._id]: prev[selectedModule._id]
                  ? prev[selectedModule._id].map((l) =>
                      l._id === lessonId ? updatedLesson : l
                    )
                  : [updatedLesson],
              }));
            }
            // Update selectedModule.lessons
            setSelectedModule((prev) =>
              prev
                ? {
                    ...prev,
                    lessons: prev.lessons
                      ? prev.lessons.map((l) =>
                          l._id === lessonId ? updatedLesson : l
                        )
                      : [updatedLesson],
                  }
                : prev
            );

            // Update top-level course/draft state to retain across modules/lessons
            if (selectedModule.isDraft) {
              setDraftModules((prev) =>
                prev.map((m) =>
                  m._id === selectedModule._id
                    ? {
                        ...m,
                        lessons: m.lessons.map((l) =>
                          l._id === lessonId ? updatedLesson : l
                        ),
                      }
                    : m
                )
              );
            } else {
              setCourse((prev) => ({
                ...prev,
                modules: prev.modules.map((m) =>
                  m._id === selectedModule._id
                    ? {
                        ...m,
                        lessons: m.lessons.map((l) =>
                          l._id === lessonId ? updatedLesson : l
                        ),
                      }
                    : m
                ),
              }));
            }

            // Make the open detail pane refresh immediately
            setSelectedLessonForUpload((prev) =>
              prev ? { ...prev, lesson: updatedLesson } : prev
            );

            // If PPT locally, conversion polling happens after save, not now
            setConversionStatus({ state: "idle", progress: null, message: "" });

            setHasChanges(true);
            setSuccessMsg({ show: true, text: "File attached (unsaved)" });
            setShowUploadFileModal(false);
          }}
        />
      </div>
    </div>
  );
}
