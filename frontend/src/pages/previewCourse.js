import React, { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import axios from "axios";
import "../css/previewCourse.css";

const API_BASE = process.env.REACT_APP_API_BASE || "http://localhost:3001";

const IconBack = () => (
  <span className="material-symbols-outlined">arrow_back</span>
);

export default function PreviewCourse() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const courseId = searchParams.get("id");

  const [course, setCourse] = useState(null);
  const [loading, setLoading] = useState(true);
  const [expandedModules, setExpandedModules] = useState({});
  const [selectedLesson, setSelectedLesson] = useState(null);
  const [completedLessons, setCompletedLessons] = useState({});
  const [lessonSlides, setLessonSlides] = useState([]);

  const handleBackClick = () => navigate(`/edit-course?id=${courseId}`);

  const toggleModule = (moduleId) =>
    setExpandedModules((prev) => ({
      ...prev,
      [moduleId]: !prev[moduleId],
    }));

  // Fetch full course data
  useEffect(() => {
    const fetchCourse = async () => {
      try {
        const res = await axios.get(`${API_BASE}/api/course/${courseId}`);
        setCourse(res.data);
      } catch (err) {
        console.error("Error fetching course:", err);
      } finally {
        setLoading(false);
      }
    };
    if (courseId) fetchCourse();
  }, [courseId]);

  // Select lesson and load its pages if PDF/PPT
  const handleLessonSelect = async (lesson) => {
    setSelectedLesson(lesson);
    setLessonSlides([]);
    const kind = lesson.media?.kind?.toLowerCase();

    if (["ppt", "pptx", "pdf"].includes(kind)) {
      try {
        const res = await axios.get(
          `${API_BASE}/api/course/lessons/${lesson._id}/pages`
        );
        setLessonSlides(res.data.pages || []);
      } catch (e) {
        console.warn("Pages not available yet:", e.message);
      }
    }
  };

  const handleLessonCompletion = (lessonId, checked) => {
    setCompletedLessons((prev) => ({ ...prev, [lessonId]: checked }));
  };

  const calculateModuleProgress = (module) => {
    const total = module.lessons?.length || 0;
    const done = module.lessons?.filter((l) => completedLessons[l._id]).length;
    return total ? Math.round((done / total) * 100) : 0;
  };

  // Display lesson content
  const renderLessonContent = () => {
    if (!selectedLesson) {
      return (
        <div className="content-placeholder-pc">
          <span className="material-symbols-outlined">description</span>
          <p>Select a lesson to preview</p>
        </div>
      );
    }

    const media = selectedLesson.media;
    if (!media)
      return (
        <div className="lesson-content-display-pc">
          <p>No media uploaded for this lesson.</p>
        </div>
      );

    const kind = media.kind?.toLowerCase();
    const streamUrl = `${API_BASE}/api/media/lesson/${selectedLesson._id}/stream`;

    // MP4 Video
    if (kind === "mp4") {
      return (
        <div className="lesson-content-display-pc">
          <video
            controls
            width="100%"
            style={{ borderRadius: "8px", marginTop: "10px" }}
          >
            <source src={streamUrl} type="video/mp4" />
            Your browser does not support the video tag.
          </video>
        </div>
      );
    }

    // PDF / PPT slides as images
    if (["pdf", "ppt", "pptx"].includes(kind)) {
      return (
        <div className="lesson-content-display-pc">
          {lessonSlides.length > 0 ? (
            <div className="slides-grid">
              {lessonSlides.map((s, i) => (
                <div key={i} className="slide-container">
                  <div className="slide-title">
                    {s.title || `Page ${i + 1}`}
                  </div>
                  <img
  src={`${API_BASE}/api/media/stream/${s.objectKey}`}
  alt={s.title || `Page ${i + 1}`}
  className="slide-image"
/>

                </div>
              ))}
            </div>
          ) : (
            <p>Pages are being generated... please check later.</p>
          )}
        </div>
      );
    }

    // Text fallback
    return (
      <div className="lesson-content-display-pc">
        <p>{selectedLesson.description || "No text content for this lesson."}</p>
      </div>
    );
  };

  if (loading)
    return (
      <div className="dashboard-pc">
        <p>Loading course...</p>
      </div>
    );

  if (!course)
    return (
      <div className="dashboard-pc">
        <p>Course not found.</p>
      </div>
    );

  return (
    <div className="dashboard-pc">
      <div className="dashboard-header-pc">
        <div style={{ display: "flex", alignItems: "center", gap: "20px" }}>
          <button className="back-button-pc" onClick={handleBackClick}>
            <IconBack />
          </button>
          <h3 className="page-heading-pc">Course Preview</h3>
        </div>
      </div>

      <div className="preview-course-container-pc">
        <h1 className="course-title-pc">{course.title}</h1>

        <div className="course-content-columns-pc">
          {/* LEFT: Modules & Lessons */}
          <div className="course-modules-column-pc">
            {course.modules?.length > 0 ? (
              course.modules.map((module) => {
                const isOpen = expandedModules[module._id];
                const progress = calculateModuleProgress(module);

                return (
                  <div key={module._id} className="module-section-pc">
                    <div
                      className={`module-section-header-pc ${
                        module.lessons?.length ? "clickable" : ""
                      }`}
                      onClick={() => toggleModule(module._id)}
                    >
                      <div>
                        <h2 className="module-section-title-pc">
                          {module.title}
                        </h2>
                        <p className="module-sections-count-pc">
                          {module.lessons?.length || 0} Lessons
                        </p>
                      </div>
                      {module.lessons?.length > 0 && (
                        <span
                          className={`material-symbols-outlined ${
                            isOpen ? "expanded" : ""
                          }`}
                        >
                          {isOpen ? "expand_less" : "expand_more"}
                        </span>
                      )}
                    </div>

                    {isOpen && (
                      <div className="module-lessons-pc">
                        <div className="progress-info-pc">
                          <div className="progress-bar-bg-pc">
                            <div
                              className="progress-bar-fill-pc"
                              style={{ width: `${progress}%` }}
                            />
                          </div>
                          <span className="progress-percentage-pc">
                            {progress}%
                          </span>
                        </div>

                        {module.lessons.map((lesson) => (
                          <div
                            key={lesson._id}
                            className={`lesson-item-pc ${
                              selectedLesson?._id === lesson._id ? "active" : ""
                            }`}
                            onClick={() => handleLessonSelect(lesson)}
                          >
                            <div className="lesson-content-pc">
                              <h3 className="lesson-title-pc">
                                {lesson.title}
                              </h3>
                              {lesson.description && (
                                <p className="lesson-description-pc">
                                  {lesson.description}
                                </p>
                              )}
                            </div>
                            <div className="lesson-checkbox-pc">
                              <input
                                type="checkbox"
                                checked={completedLessons[lesson._id] || false}
                                onChange={(e) =>
                                  handleLessonCompletion(
                                    lesson._id,
                                    e.target.checked
                                  )
                                }
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })
            ) : (
              <p>No modules available.</p>
            )}
          </div>

          {/* RIGHT: Lesson Preview */}
          <div className="course-content-column-pc">
            <h2 className="column-title-pc">
              {selectedLesson ? selectedLesson.title : "Lesson Content"}
            </h2>
            {renderLessonContent()}
          </div>
        </div>
      </div>
    </div>
  );
}
