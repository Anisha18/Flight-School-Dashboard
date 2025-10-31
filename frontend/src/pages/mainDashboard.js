import React, { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import "../css/mainDashboard.css";
import "../css/studentToolBar.css";
import "../css/studentListTable.css";
import StudentToolBar from "../components/studentToolBar";
import AddStudent from "../components/addStudent";
import axios from "axios";
// API base URL from environment variables
const API_BASE = process.env.REACT_APP_API_BASE;
function toTitleCase(str = "") {
  return str
    .toLowerCase()
    .split(" ")
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}
// Map API student data to frontend format
function mapApiStudent(s) {
  const first = toTitleCase(s.firstName || "");
  const last = toTitleCase(s.lastName || "");
  const name = [first, last].filter(Boolean).join(" ") || "Unknown";
  const enrollmentTimestamp = s.mostRecentEnrollmentDate
    ? Date.parse(s.mostRecentEnrollmentDate)
    : Number.NaN;
  const safeEnrollmentTimestamp = Number.isFinite(enrollmentTimestamp)
    ? enrollmentTimestamp
    : 0;
  const createdTimestamp = s.createdAt ? Date.parse(s.createdAt) : Number.NaN;
  const safeCreatedTimestamp = Number.isFinite(createdTimestamp)
    ? createdTimestamp
    : 0;
// Return mapped student object
  return {
    id: s.userId || s._id,
    name,
    mostRecentEnrollment: s.mostRecentEnrollment || "PPL",
    group: s.groups || "-",
    overallTheoryCompleted: s.overallTheoryCompleted || "0%",
    weakestArea: s.weakestArea || "-",
    examReadiness: s.examReadiness || "-",
    mostRecentExamResults: s.mostRecentExamResults || "-",
    mostRecentEnrollmentDate: s.mostRecentEnrollmentDate || null,
    createdAt: s.createdAt || null,
    creationTimestamp: safeCreatedTimestamp,
    mostRecentEnrollmentTimestamp: safeEnrollmentTimestamp,
  };
}
// Main Dashboard component
export default function MainDashboard() {
  const navigate = useNavigate();
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [searchTerm, setSearchTerm] = useState("");
  const [selectedFilter, setSelectedFilter] = useState(null);

  const [open, setOpen] = useState(false);
  const [successOpen, setSuccessOpen] = useState(false);
  const [courses, setCourses] = useState([]);
  const [coursesLoading, setCoursesLoading] = useState(true);
  const [coursesError, setCoursesError] = useState("");
  const [showAllStudents, setShowAllStudents] = useState(false);
  const [isCourseScrollable, setIsCourseScrollable] = useState(false);
  const courseSliderRef = useRef(null);
// Handle navigation to allocate student page
  const handleAllocateStudent = () => {
    navigate("/student-groups");
  };
// Fetch all students on mount
  useEffect(() => {
    const controller = new AbortController();

    async function loadStudents() {
      try {
        setLoading(true);
        setError("");

        const res = await axios.get(`${API_BASE}/api/students`, {
          signal: controller.signal,
          timeout: 10000,
        });
// Fetch all students on mount
        const list = Array.isArray(res.data?.students) ? res.data.students : [];
        setStudents(list.map(mapApiStudent));
      } catch (e) {
        if (e.name !== "CanceledError" && e.name !== "AbortError") {
          console.error(e);
          setError("Failed to load students. Please check the API endpoint.");
        }
      } finally {
        setLoading(false);
      }
    }

    loadStudents();
    return () => controller.abort();
  }, []);
// Fetch courses on mount
  useEffect(() => {
    const controller = new AbortController();
// Load courses from API
    async function loadCourses() {
      try {
        setCoursesLoading(true);
        setCoursesError("");

        const res = await axios.get(`${API_BASE}/api/course/basic`, {
          signal: controller.signal,
          timeout: 10000,
        });

        const list = Array.isArray(res.data) ? res.data : [];
        setCourses(
          list.map((course) => ({
            id: course._id || course.id,
            title: course.title || course.name || "Untitled Course",
          }))
        );
      } catch (e) {
        if (e.name !== "CanceledError" && e.name !== "AbortError") {
          console.error(e);
          setCoursesError("Failed to load courses.");
        }
      } finally {
        setCoursesLoading(false);
      }
    }
// Call loadCourses function
    loadCourses();
    return () => controller.abort();
  }, []);
// Check if course slider is scrollable
  useEffect(() => {
    const updateScrollable = () => {
      if (!courseSliderRef.current) {
        setIsCourseScrollable(false);
        return;
      }
      const { scrollWidth, clientWidth } = courseSliderRef.current;
      setIsCourseScrollable(scrollWidth - clientWidth > 4);
    };

    const timer = requestAnimationFrame(updateScrollable);
    window.addEventListener("resize", updateScrollable);
// Cleanup on unmount
    return () => {
      cancelAnimationFrame(timer);
      window.removeEventListener("resize", updateScrollable);
    };
  }, [courses, coursesLoading, coursesError]);

  const handleCourseClick = (courseId) => {
    if (!courseId) return;
    navigate(`/edit-course?id=${courseId}`);
  };
// Scroll courses left or right
  const scrollCourses = (direction) => {
    if (!courseSliderRef.current) return;
    const scrollAmount = direction === "left" ? -320 : 320;
    courseSliderRef.current.scrollBy({
      left: scrollAmount,
      behavior: "smooth",
    });
  };
// Handle navigation to student details page
  const handleStudentClick = (studentId) => {
    if (!studentId) return;
    navigate(`/students/${studentId}`);
  };
// Get style class for exam readiness
  const getExamReadinessStyle = (readiness) => {
    switch (String(readiness)) {
      case "High":
        return "text-green-600 font-semibold";
      case "Moderate":
        return "text-yellow-600 font-semibold";
      case "Low":
        return "text-red-600 font-semibold";
      default:
        return "text-gray-600";
    }
  };
// Filtered + searched students
  const filteredStudents = useMemo(() => {
    let list = [...students];

    if (selectedFilter) {
      const f = String(selectedFilter).toLowerCase();
      list = list.filter(
        (s) => String(s.mostRecentEnrollment).toLowerCase() === f
      );
    }

    if (searchTerm) {
      const q = searchTerm.toLowerCase();
      list = list.filter((s) => String(s.name).toLowerCase().includes(q));
    }

    list.sort((a, b) => {
      const createdDelta =
        (b.creationTimestamp || 0) - (a.creationTimestamp || 0);
      if (createdDelta !== 0) return createdDelta;
      return (
        (b.mostRecentEnrollmentTimestamp || 0) -
        (a.mostRecentEnrollmentTimestamp || 0)
      );
    });

    return list;
  }, [students, selectedFilter, searchTerm]);

  const enrolledCount = students.length;
  const displayedStudents = useMemo(
    () => (showAllStudents ? filteredStudents : filteredStudents.slice(0, 3)),
    [showAllStudents, filteredStudents]
  );
  const hasMoreStudents = filteredStudents.length > 3;
// Reset showAllStudents when filters or search change
  useEffect(() => {
    setShowAllStudents(false);
  }, [selectedFilter, searchTerm, students]);

  return (
    <div className="mainDashboard">
      <div className="mainContent">
        <div className="student-dashboard-container">
          <div className="dashboard-header">
            <h3
              className="text-xl font-semibold mb-4"
              style={{
                fontFamily: "Montserrat, sans-serif",
                fontWeight: 700,
                fontSize: "24px",
                lineHeight: "26px",
                marginTop: "44px",
              }}
            >
              Welcome back, Flight ABC!
            </h3>
          </div>
        </div>

        <div className="student-dashboard-container">
          <div
            className="toolbar-container"
            style={{ display: "flex", gap: "8px" }}
          >
            <div
              className="toolbar-section bordered-section toolbar-section--search"
              style={{ border: "1.5px solid #ffffffff" }}
            >
              <div className="" style={{ width: "100%" }}>
                <div className="tags-container">
                  {["RPL", "PPL", "CPL"].map((tag) => (
                    <span
                      key={tag}
                      className={`filter-tag ${
                        selectedFilter === tag ? "active" : ""
                      }`}
                      onClick={() => {
                        if (selectedFilter === tag) {
                          setSelectedFilter(null);
                        } else {
                          setSelectedFilter(tag);
                        }
                      }}
                    >
                      {tag}
                    </span>
                  ))}
                </div>
                <div className="search-wrapper">
                  <input
                    type="text"
                    placeholder="Student Search"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="search-input"
                  />
                  <svg
                    className="search-icon"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                    width="20"
                    height="20"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                    />
                  </svg>
                </div>
              </div>
            </div>

            <div className="toolbar-section bordered-section toolbar-section--enrolled">
              <div className="section-content">
                <span className="section-label">Total Enrolled Students</span>
                <span
                  className="section-value"
                  style={{ fontSize: "40px", fontWeight: "700" }}
                >
                  {enrolledCount}
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="course-library-section">
          <div className="course-library-box">
            <div className="course-library-header">
              <h4 className="course-library-title">Course Library</h4>
            </div>

            <div className="course-slider-container">
              <button
                type="button"
                className="course-slider-nav"
                aria-label="Scroll courses left"
                onClick={() => scrollCourses("left")}
                disabled={!isCourseScrollable}
              >
                <span className="material-symbols-outlined">chevron_left</span>
              </button>

              <div className="course-slider" ref={courseSliderRef}>
                {courses.map((course) => (
                  <button
                    key={course.id}
                    type="button"
                    className="course-card"
                    onClick={() => handleCourseClick(course.id)}
                  >
                    <div className="course-card-content">
                      <span className="course-card-label">{course.title}</span>
                    </div>
                  </button>
                ))}

                {coursesLoading && (
                  <div
                    className="course-card course-card--status"
                    role="status"
                  >
                    <span className="course-card-label">Loading courses…</span>
                  </div>
                )}

                {!!coursesError && (
                  <div
                    className="course-card course-card--status course-card--error"
                    role="alert"
                  >
                    <span className="course-card-label">{coursesError}</span>
                  </div>
                )}

                {!coursesLoading && !coursesError && courses.length === 0 && (
                  <div className="course-card course-card--status">
                    <span className="course-card-label">
                      No courses available.
                    </span>
                  </div>
                )}
              </div>

              <button
                type="button"
                className="course-slider-nav"
                aria-label="Scroll courses right"
                onClick={() => scrollCourses("right")}
                disabled={!isCourseScrollable}
              >
                <span className="material-symbols-outlined">chevron_right</span>
              </button>
            </div>
          </div>
        </div>

        <div
          className="rounded-xl ring-[3px] student-table-container"
          style={{ border: "1.5px solid #1271ff", borderRadius: "20px" }}
        >
          <div className="student-table-scroll rounded-[inherit] p-4 md:p-6">
            <table className="student-table w-full text-left">
              <thead>
                <tr>
                  <th
                    className="table-header text-left py-4"
                    style={{ paddingLeft: "60px" }}
                  >
                    Student
                  </th>
                  <th className="table-header text-left py-4">
                    Most Recent Enrollment
                  </th>
                  <th className="table-header text-left py-4">
                    Overall Theory Completed
                  </th>
                  <th className="table-header text-left py-4">Weakest Area</th>
                  <th className="table-header text-left py-4">
                    Exam Readiness
                  </th>
                  <th className="table-header text-left py-4">
                    Most Recent Exam Results
                  </th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={6} className="py-6 text-center">
                      Loading students...
                    </td>
                  </tr>
                ) : error ? (
                  <tr>
                    <td colSpan={6} className="py-6 text-center text-red-600">
                      {error}
                    </td>
                  </tr>
                ) : (
                  <>
                    {displayedStudents.map((student) => (
                      <tr key={student.id} className="border-b border-gray-200">
                        <td className="py-4">
                          <div className="student-info">
                            <div className="student-avatar">
                              {String(student.name || "")
                                .split(" ")
                                .map((n) => n[0])
                                .join("")
                                .toUpperCase()}
                            </div>
                            <span
                              className="student-name clickable"
                              onClick={() => handleStudentClick(student.id)}
                              title="Click to view student details"
                            >
                              {student.name}
                            </span>
                          </div>
                        </td>
                        <td className="py-4">{student.mostRecentEnrollment}</td>
                        <td className="py-4">
                          <div className="progress-container">
                            <div className="progress-bar">
                              <div
                                className="progress-fill"
                                style={{
                                  width: student.overallTheoryCompleted,
                                }}
                              />
                            </div>
                            <span className="py-4">
                              {student.overallTheoryCompleted}
                            </span>
                          </div>
                        </td>
                        <td className="py-4">{student.weakestArea}</td>
                        <td
                          className={`py-4 ${getExamReadinessStyle(
                            student.examReadiness
                          )}`}
                        >
                          {student.examReadiness}
                        </td>
                        <td className="py-4">
                          <span className="exam-results-badge">
                            {student.mostRecentExamResults}
                          </span>
                        </td>
                      </tr>
                    ))}

                    {!displayedStudents.length && (
                      <tr>
                        <td
                          colSpan={6}
                          className="py-8 text-center text-gray-500"
                        >
                          No students found.
                        </td>
                      </tr>
                    )}

                    {hasMoreStudents && (
                      <tr>
                        <td colSpan={6} className="py-4">
                          <div className="button-container">
                            <button
                              type="button"
                              onClick={() => navigate("/students")}
                              aria-label="Open student dashboard"
                            >
                              Student Dashboard
                            </button>
                          </div>
                        </td>
                      </tr>
                    )}
                  </>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <AddStudent
          visible={open}
          onClose={() => setOpen(false)}
          onSaved={() => {
            setOpen(false);
            setSuccessOpen(true);
            setShowAllStudents(false);

            axios
              .get(`${API_BASE}/api/students`)
              .then((res) => {
                const list = Array.isArray(res.data?.students)
                  ? res.data.students
                  : [];
                setStudents(list.map(mapApiStudent));
              })
              .catch((err) => console.error(err));
          }}
        />

        {successOpen && (
          <div className="success-modal-backdrop">
            <div className="success-modal">
              <h2>Success!</h2>
              <p>Student successfully added.</p>
              <button
                className="btn btn-primary"
                onClick={() => setSuccessOpen(false)}
              >
                Close
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
