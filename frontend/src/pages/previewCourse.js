import React, { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import axios from "axios";
import "../css/previewCourse.css";

const API_BASE = process.env.REACT_APP_API_BASE || "http://localhost:3001";

const IconBack = () => (
  <span className="material-symbols-outlined">arrow_back</span>
);

// Helper component to display manual content
const ManualContentDisplay = ({ savedItems }) => {
  if (!savedItems || savedItems.length === 0) {
    return <p>No manual text or image content.</p>;
  }

  return (
    <div className="manual-content-list-pc">
      {savedItems.map((item, index) => (
        <div key={index} className={`manual-item-pc manual-item-${item.type}`}>
          {item.type === "text" ? (
            // Display text item
            <div className="manual-text-pc">
              <p>{item.content}</p>
            </div>
          ) : item.type === "image" ? (
            // Display image item
            <div className="manual-image-pc">
              <img
                // The URL is already constructed to point to the correct endpoint
                // in CourseInfoEdit, so we can use it directly.
                src={item.imageUrl}
                alt={item.content || `Image ${index + 1}`}
                onError={(e) => {
                  e.currentTarget.src =
                    "https://via.placeholder.com/200?text=Image+Unavailable";
                }}
              />
              {item.content && (
                <span className="image-caption-pc">{item.content}</span>
              )}
            </div>
          ) : null}
        </div>
      ))}
    </div>
  );
};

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
  // State for manual content
  const [lessonContent, setLessonContent] = useState(null);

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

  // Select lesson and load its pages if PDF/PPT or manual content
  const handleLessonSelect = async (lesson) => {
    setSelectedLesson(lesson);
    setLessonSlides([]);
    setLessonContent(null); // Clear previous content

    const kind = lesson.media?.kind?.toLowerCase();

    // Check for PDF/PPT/PPTX media types
    if (["ppt", "pptx", "pdf"].includes(kind)) {
      try {
        const res = await axios.get(
          `${API_BASE}/api/course/lessons/${lesson._id}/pages`
        );
        
        // Filter the pages to keep only visible ones.
        // The condition `page.visible !== false` ensures pages that are `true` or `undefined` (default) are shown.
        const visiblePages = (res.data.pages || []).filter(
          (page) => page.visible !== false
        );
        
        setLessonSlides(visiblePages); 
      } catch (e) {
        console.warn("Pages not available yet:", e.message);
      }
      return; 
    }

    
    // Normalize image URLs as done in CourseInfoEdit.jsx to ensure the full URL is available
    if (Array.isArray(lesson.savedItems) && lesson.savedItems.length > 0) {
      const items = lesson.savedItems.map((item) => {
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
      setLessonContent(items);
    } else {
      setLessonContent([]);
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
    const kind = media?.kind?.toLowerCase();

    
    if (media) {
      const streamUrl = `${API_BASE}/api/media/lesson/${selectedLesson._id}/stream`;

      // Video content
      if (kind === "mp4") {
        return (
          <div className="lesson-content-display-pc">
            <video controls style={{ borderRadius: "8px", marginTop: "10px" }}>
              <source src={streamUrl} type="video/mp4" />
              Your browser does not support the video tag.
            </video>
          </div>
        );
      }

      // PDF/PPT slide content (already filtered for visibility in handleLessonSelect)
      if (["pdf", "ppt", "pptx"].includes(kind)) {
        return (
          <div className="lesson-content-display-pc">
            {lessonSlides.length > 0 ? (
              <div className="slides-grid">
                {lessonSlides.map((s, i) => (
                  <div key={s.objectKey || i} className="slide-container">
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
              <p>
                No visible pages available for this lesson, or pages are being
                generated.
              </p>
            )}
          </div>
        );
      }
    }

    // Manual (Text/Image) content
    if (lessonContent) {
      return (
        <div className="lesson-content-display-pc">
          <ManualContentDisplay savedItems={lessonContent} />
        </div>
      );
    }

    // Fallback if no media or manual content is present
    return (
      <div className="lesson-content-display-pc">
        <p>No content has been uploaded for this lesson.</p>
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
          <h3
            className="page-heading-pc"
            style={{ marginTop: "38px", marginBottom: "3px" }}
          >
            Course Preview
          </h3>
        </div>
      </div>

      <div className="preview-course-container-pc">
        <div className="course-title-pc">{course.title}</div>

        <div className="course-content-columns-pc">
          {/* Course Modules Column */}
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

          {/* Lesson Content Column */}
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
