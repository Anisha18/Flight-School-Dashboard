import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import StudentListTable from "../components/studentListTable";
import "../css/dashboard.css";

const API_BASE = process.env.REACT_APP_API_BASE;
const STUDENT_FILTERS = ["RPL", "PPL", "CPL"];

function mapCourse(course, idx) {
  const title = (course?.title || "").trim();
  const safeTitle = title || "Untitled Course";

  return {
    id: course?._id || course?.id || `course-${idx}`,
    title: safeTitle,
  };
}

function toTitleCase(str = "") {
  return str
    .toLowerCase()
    .split(" ")
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

function mapApiStudent(student) {
  const first = toTitleCase(student.firstName || "");
  const last = toTitleCase(student.lastName || "");
  const name = [first, last].filter(Boolean).join(" ") || "Unknown";

  return {
    id: student.userId || student._id,
    name,
    mostRecentEnrollment: student.mostRecentEnrollment || "PPL",
    group: student.groups || "-",
    overallTheoryCompleted: student.overallTheoryCompleted || "0%",
    weakestArea: student.weakestArea || "-",
    examReadiness: student.examReadiness || "-",
    mostRecentExamResults: student.mostRecentExamResults || "-",
  };
}

export default function Dashboard() {
  const navigate = useNavigate();

  const [courses, setCourses] = useState([]);
  const [coursesLoading, setCoursesLoading] = useState(true);
  const [coursesError, setCoursesError] = useState("");

  const [students, setStudents] = useState([]);
  const [studentsLoading, setStudentsLoading] = useState(true);
  const [studentsError, setStudentsError] = useState("");
  const [studentSearchTerm, setStudentSearchTerm] = useState("");
  const [studentFilter, setStudentFilter] = useState(null);

  useEffect(() => {
    const controller = new AbortController();

    async function loadCourses() {
      try {
        setCoursesLoading(true);
        setCoursesError("");

        const response = await axios.get(`${API_BASE}/api/course/basic`, {
          signal: controller.signal,
          timeout: 10000,
        });

        const list = Array.isArray(response.data) ? response.data : [];
        setCourses(list.map(mapCourse));
      } catch (err) {
        if (err.name !== "CanceledError" && err.name !== "AbortError") {
          console.error(err);
          setCoursesError(
            "Unable to load courses. Please verify the API is running."
          );
        }
      } finally {
        setCoursesLoading(false);
      }
    }

    loadCourses();

    return () => controller.abort();
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    async function loadStudents() {
      try {
        setStudentsLoading(true);
        setStudentsError("");

        const res = await axios.get(`${API_BASE}/api/students`, {
          signal: controller.signal,
          timeout: 10000,
        });

        const list = Array.isArray(res.data?.students)
          ? res.data.students
          : [];
        setStudents(list.map(mapApiStudent));
      } catch (err) {
        if (err.name !== "CanceledError" && err.name !== "AbortError") {
          console.error(err);
          setStudentsError(
            "Failed to load students. Please check the API endpoint."
          );
        }
      } finally {
        setStudentsLoading(false);
      }
    }

    loadStudents();
    return () => controller.abort();
  }, []);

  const filteredStudents = useMemo(() => {
    let list = students;

    if (studentFilter) {
      const filter = String(studentFilter).toLowerCase();
      list = list.filter(
        (student) =>
          String(student.mostRecentEnrollment).toLowerCase() === filter
      );
    }

    if (studentSearchTerm) {
      const query = studentSearchTerm.toLowerCase();
      list = list.filter((student) =>
        String(student.name).toLowerCase().includes(query)
      );
    }

    return list;
  }, [students, studentFilter, studentSearchTerm]);

  const enrolledCount = students.length;

  const handleFilterChange = (filter) => {
    setStudentFilter((prev) => (prev === filter ? null : filter));
  };

  return (
    <div className="dashboard-page">
      <header className="dashboard-hero">
        <h1>Welcome back, Flight ABC!</h1>
        <p>Stay on top of your student progress and course library.</p>
      </header>

      <section className="student-overview-row">
        <div className="student-overview-card">
          <div className="student-filters">
            {STUDENT_FILTERS.map((filter) => (
              <button
                key={filter}
                type="button"
                className={`student-filter-chip ${
                  studentFilter === filter ? "active" : ""
                }`}
                onClick={() => handleFilterChange(filter)}
              >
                {filter}
              </button>
            ))}
          </div>
          <div className="student-search-field">
            <label htmlFor="student-search" className="sr-only">
              Student Search
            </label>
            <input
              id="student-search"
              type="search"
              value={studentSearchTerm}
              onChange={(event) => setStudentSearchTerm(event.target.value)}
              placeholder="Student Search"
            />
            <span className="material-symbols-outlined">search</span>
          </div>
        </div>

        <div className="stat-card stat-card--outline">
          <span className="stat-label">Enrolled Students</span>
          <span className="stat-value">{enrolledCount}</span>
        </div>
      </section>

      <section className="course-library">
        <header className="course-library-header">
          <h2>Course Library</h2>
          {coursesLoading && <span className="course-status">Loading…</span>}
          {!coursesLoading && !!coursesError && (
            <span className="course-status error">{coursesError}</span>
          )}
        </header>

        {!coursesLoading && !coursesError && courses.length === 0 && (
          <div className="course-empty">No courses available.</div>
        )}

        <div className="course-grid">
          {courses.map((course) => (
            <article key={course.id} className="course-card">
              <span className="course-title">{course.title}</span>
            </article>
          ))}
        </div>
      </section>

      <section className="student-table-wrapper">
        <div className="student-table-block">
          <StudentListTable
            students={filteredStudents}
            loading={studentsLoading}
            error={studentsError}
          />
          <button
            type="button"
            className="student-table-cta"
            onClick={() => navigate("/students")}
          >
            Student Dashboard
          </button>
        </div>
      </section>
    </div>
  );
}
