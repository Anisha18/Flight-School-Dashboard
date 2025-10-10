import React, { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import axios from "axios";
import "../css/previewCourse.css";

const IconBack = () => (
  <span className="material-symbols-outlined">arrow_back</span>
);

const API_BASE = process.env.REACT_APP_API_BASE;

// Dummy course data for demonstration
const DUMMY_COURSE_DATA = {
  id: "course-demo-001",
  title: "Aviation Academy Training Course",
  description:
    "Comprehensive aviation training program covering safety, procedures, and regulations",
  modules: [
    {
      id: "module-1",
      title: "Aviation Safety Fundamentals",
      description: "Core safety principles and regulations",
      lessons: [
        {
          id: "lesson-1-1",
          title: "Safety Manual PDF",
          description:
            "Complete aviation safety manual with regulations and procedures",
        },
        {
          id: "lesson-1-2",
          title: "Emergency Procedures",
          description: "Step-by-step emergency response protocols",
        },
        {
          id: "lesson-1-3",
          title: "Flight Safety Manual",
          description:
            "Comprehensive flight safety guidelines and best practices",
        },
      ],
    },
    {
      id: "module-2",
      title: "Pre-flight Operations",
      description: "Aircraft inspection and pre-flight procedures",
      lessons: [
        {
          id: "lesson-2-1",
          title: "Aircraft Inspection Guide",
          description: "Visual inspection techniques and checklists",
        },
        {
          id: "lesson-2-2",
          title: "Weather Assessment",
          description: "Reading weather reports and making go/no-go decisions",
        },
        {
          id: "lesson-2-3",
          title: "Maintenance Manual PDF",
          description: "Aircraft maintenance procedures and documentation",
        },
      ],
    },
    {
      id: "module-3",
      title: "Navigation & Communication",
      description: "Radio procedures and navigation techniques",
      lessons: [
        {
          id: "lesson-3-1",
          title: "Radio Communication Procedures",
          description: "Standard phraseology and communication protocols",
        },
        {
          id: "lesson-3-2",
          title: "Navigation Chart Manual",
          description: "Reading and interpreting aviation charts and maps",
        },
      ],
    },
  ],
};

// Dummy content components for demonstration
const PDFContentDisplay = ({ lesson }) => {
  const totalPages = 3; // Simulating 3 pages

  // Generate different images for each page - using real image for demonstration
  const getPageImageUrl = (pageNum) => {
    // Use the real image for all pages as demonstration
    return "https://plus.unsplash.com/premium_photo-1678727128629-72543d1c2268?q=80&w=3049&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D";
  };

  // Generate array of all pages
  const pages = Array.from({ length: totalPages }, (_, index) => index + 1);

  return (
    <div className="lesson-content-display-pc">
      <div className="pdf-container-pc">
        <div className="pdf-pages-list-pc">
          {pages.map((pageNum) => (
            <div key={pageNum} className="pdf-page-container-pc">
              <div className="pdf-page-title-pc">Page {pageNum}</div>
              <img
                src={getPageImageUrl(pageNum)}
                alt={`PDF Page ${pageNum}`}
                className="pdf-page-image-pc"
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

const TextImageContentDisplay = ({ lesson }) => (
  <div className="lesson-content-display-pc">
    <div className="text-image-container-pc">
      <div className="content-block-pc">
        <p>
          Lorem ipsum dolor sit amet consectetur. Semper tristique vulputate
          diam nam purus. Massa lacus fringilla nunc aliquam congue enim
          bibendum. Venenatis dolor arcu vitae in diam. Phasellus at imperdiet
          rhoncus enim non erat sed amet. Magna fames tortor posuere vestibulum
          eu proin eget. Eleifend pellentesque est ac ac nulla nisl tortor. Sit
          arcu eu enim mollis. Pellentesque egestas sed felis rutrum pulvinar
          elit sapien dolor. Posuere at in duis vitae.
        </p>
      </div>

      <div className="image-block-pc">
        <img
          src="https://plus.unsplash.com/premium_photo-1678727128621-32b15259ee26?q=80&w=3049&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D"
          alt="Aircraft Inspection"
        />
      </div>

      <div className="content-block-pc">
        <p>
          Magnis proin molestie quis tempus sed proin gravida. Duis pellentesque
          elit eget nascetur dui habitant enim lectus id. Proin aenean at justo
          magna pellentesque blandit libero id. Feugiat elit massa morbi
          dignissim urna. Aliquet viverra quam elit nulla pharetra justo odio.
          Pellentesque est quam at neque ipsum cras dolor odio pulvinar. Mattis
          eu nulla pretium urna eleifend augue auctor. Enim sit posuere justo
          amet scelerisque. Venenatis congue quam ipsum sed sed et. Vestibulum
          cursus a ac amet. At nam a semper faucibus tellus scelerisque ac.
          Velit a ornare amet arcu augue donec ac vestibulum odio. Consequat
          duis erat integer dignissim. Euismod amet vitae commodo mi. Sed est
          gravida non id elit.
        </p>
      </div>
    </div>
  </div>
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

  const handleBackClick = () => {
    navigate(`/edit-course?id=${courseId}`);
  };

  const toggleModule = (moduleId) => {
    setExpandedModules((prev) => ({
      ...prev,
      [moduleId]: !prev[moduleId],
    }));
  };

  const handleLessonSelect = (lesson) => {
    setSelectedLesson(lesson);
  };

  // Function to determine content type for demo purposes
  const getLessonContentType = (lesson) => {
    // Demo logic: odd index lessons show PDF, even index lessons show text+image
    const lessonTitle = lesson.title || "";
    if (
      lessonTitle.toLowerCase().includes("manual") ||
      lessonTitle.toLowerCase().includes("pdf")
    ) {
      return "pdf";
    }
    return "text_image";
  };

  // Function to render lesson content - show both text+image and PDF
  const renderLessonContent = () => {
    if (!selectedLesson) {
      return (
        <div className="content-placeholder-pc">
          <span className="material-symbols-outlined">description</span>
          <p>Course content will be displayed here</p>
        </div>
      );
    }

    return (
      <div className="combined-content-display-pc">
        <TextImageContentDisplay lesson={selectedLesson} />
        <PDFContentDisplay lesson={selectedLesson} />
      </div>
    );
  };

  const handleLessonCompletion = (lessonId, isCompleted) => {
    setCompletedLessons((prev) => ({
      ...prev,
      [lessonId]: isCompleted,
    }));
  };

  const calculateModuleProgress = (module) => {
    if (!module.lessons || module.lessons.length === 0) return 0;

    const completedCount = module.lessons.filter(
      (lesson) => completedLessons[lesson.id || lesson.title]
    ).length;

    return Math.round((completedCount / module.lessons.length) * 100);
  };

  // Fetch course data
  useEffect(() => {
    const fetchCourse = async () => {
      if (!courseId) {
        // Use dummy data for demonstration when no courseId
        setCourse(DUMMY_COURSE_DATA);
        setLoading(false);
        return;
      }

      try {
        const response = await axios.get(`${API_BASE}/api/course/${courseId}`);
        setCourse(response.data);
      } catch (error) {
        console.error("Error fetching course:", error);
        // Fallback to dummy data on error
        setCourse(DUMMY_COURSE_DATA);
      } finally {
        setLoading(false);
      }
    };

    fetchCourse();
  }, [courseId]);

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
        <div className="preview-course-content-pc">
          {/* Course Title Section */}
          <div className="course-title-section-pc">
            <h1 className="course-title-pc">
              {loading
                ? "Loading..."
                : course
                ? course.title || "Untitled Course"
                : "Course not found"}
            </h1>
          </div>

          {/* Two Column Layout */}
          <div className="course-content-columns-pc">
            {/* Left Column - Individual Module Sections */}
            <div className="course-modules-column-pc">
              {loading ? (
                <div className="module-section-pc">
                  <p className="loading-text-pc">Loading modules...</p>
                </div>
              ) : course && course.modules && course.modules.length > 0 ? (
                course.modules.map((module, index) => {
                  const moduleId = module.id || `module-${index}`;
                  const isExpanded = expandedModules[moduleId];
                  const hasLessons =
                    module.lessons && module.lessons.length > 0;

                  return (
                    <div key={moduleId} className="module-section-pc">
                      <div
                        className={`module-section-header-pc ${
                          hasLessons ? "clickable" : ""
                        }`}
                        onClick={() => hasLessons && toggleModule(moduleId)}
                      >
                        <div className="module-info-pc">
                          <h2 className="module-section-title-pc">
                            {module.title || `Module ${index + 1}`}
                          </h2>
                          <p className="module-sections-count-pc">
                            {hasLessons
                              ? `${module.lessons.length} Section${
                                  module.lessons.length !== 1 ? "s" : ""
                                }`
                              : "0 Sections"}
                          </p>
                        </div>
                        {hasLessons && (
                          <span
                            className={`module-expand-icon-pc ${
                              isExpanded ? "expanded" : ""
                            }`}
                          >
                            <span className="material-symbols-outlined">
                              {isExpanded ? "expand_less" : "expand_more"}
                            </span>
                          </span>
                        )}
                      </div>

                      {hasLessons && isExpanded && (
                        <div className="module-lessons-pc">
                          {/* Progress Bar */}
                          <div className="module-progress-container-pc">
                            <div className="progress-info-pc">
                              <div className="progress-bar-bg-pc">
                                <div
                                  className="progress-bar-fill-pc"
                                  style={{
                                    width: `${calculateModuleProgress(
                                      module
                                    )}%`,
                                  }}
                                ></div>
                              </div>
                              <span className="progress-percentage-pc">
                                {calculateModuleProgress(module)}%
                              </span>
                            </div>
                          </div>

                          {/* Lessons List */}
                          {module.lessons.map((lesson, lessonIndex) => (
                            <div
                              key={lesson.id || lessonIndex}
                              className="lesson-item-pc"
                              onClick={() => handleLessonSelect(lesson)}
                              style={{ cursor: "pointer" }}
                            >
                              <div className="lesson-content-pc">
                                <h3 className="lesson-title-pc">
                                  {lesson.title || `Lesson ${lessonIndex + 1}`}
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
                                  className="lesson-check-input-pc"
                                  id={`lesson-${moduleId}-${lessonIndex}`}
                                  checked={
                                    completedLessons[
                                      lesson.id || lesson.title
                                    ] || false
                                  }
                                  onChange={(e) => {
                                    e.stopPropagation();
                                    handleLessonCompletion(
                                      lesson.id || lesson.title,
                                      e.target.checked
                                    );
                                  }}
                                />
                                <label
                                  htmlFor={`lesson-${moduleId}-${lessonIndex}`}
                                  className="lesson-check-label-pc"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  <span className="lesson-checkmark-pc"></span>
                                </label>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })
              ) : (
                <div className="module-section-pc">
                  <p className="empty-state-pc">No modules available</p>
                </div>
              )}
            </div>

            {/* Right Column - Dynamic based on selected lesson */}
            <div className="course-content-column-pc">
              <h2 className="column-title-pc">
                {selectedLesson
                  ? `Course Content - ${
                      selectedLesson.title || "Untitled Lesson"
                    }`
                  : "Course Content"}
              </h2>
              {renderLessonContent()}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
