import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import "../css/studentDashboard.css";
import StudentListTable from "../components/studentListTable";
import StudentToolBar from "../components/studentToolBar";
import AddStudent from "../components/addStudent";
import axios from "axios";

const API_BASE = process.env.REACT_APP_API_BASE;
  // Convert string to Title Case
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
  };
}
// Student Dashboard component
export default function StudentDashboard() {
  const navigate = useNavigate();
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
// Search and filter states
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedFilter, setSelectedFilter] = useState(null);
// Modal visibility states
  const [open, setOpen] = useState(false);
  const [successOpen, setSuccessOpen] = useState(false);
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

  // Filtered + searched students
  const filteredStudents = useMemo(() => {
    let list = students;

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

    return list;
  }, [students, selectedFilter, searchTerm]);
// Render component
  return (
    <div className="studentDashboard">
      <div className="mainContent">
        <StudentToolBar
          searchTerm={searchTerm}
          onSearchChange={setSearchTerm}
          totalStudents={students.length}
          selectedFilter={selectedFilter}
          onFilterChange={setSelectedFilter}
          onAddStudent={() => setOpen(true)}
          onAllocateStudent={handleAllocateStudent}
        />

        <StudentListTable
          students={filteredStudents}
          loading={loading}
          error={error}
        />

        <AddStudent
          visible={open}
          onClose={() => setOpen(false)}
          onSaved={() => {
            setOpen(false);
            setSuccessOpen(true);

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
