import React, { useEffect, useMemo, useState } from "react";
import "../css/studentDashboard.css";
import StudentListTable from "../components/ studentListTable";
import StudentToolBar from "../components/studentToolBar";
import axios from "axios";


const API_BASE = process.env.REACT_APP_API_BASE;


function mapApiStudent(s, idx) {
  const name = [s.firstName, s.lastName].filter(Boolean).join(" ") || "Unknown";
  return {
    id: s._id || s.id || idx,
    name,
  
    mostRecentEnrollment: s.mostRecentEnrollment || "PPL",
    group: s.group || "PPL Students",
    overallTheoryCompleted: s.overallTheoryCompleted || "0%",
    weakestArea: s.weakestArea || "-",
    examReadiness: s.examReadiness || "In Progress",
    mostRecentExamResults: s.mostRecentExamResults || "-",
  };
}

export default function StudentDashboard() {
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [searchTerm, setSearchTerm] = useState("");
  const [selectedFilter, setSelectedFilter] = useState(null);

  useEffect(() => {
    const controller = new AbortController();

    async function load() {
      try {
        setLoading(true);
        setError("");
        const res = await axios.get(`${API_BASE}/api/students`, {
          signal: controller.signal,   
          timeout: 10000,
        });
        const data = res.data;
        const list = Array.isArray(data?.students) ? data.students : [];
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

    load();
    return () => controller.abort();
  }, []);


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

  return (
    <div className="studentDashboard">
      <div className="mainContent">
        <StudentToolBar
          searchTerm={searchTerm}
          onSearchChange={setSearchTerm}
          totalStudents={students.length}
          selectedFilter={selectedFilter}
          onFilterChange={setSelectedFilter}
          onAddStudent={() => console.log("Add new student")}
        />
        <StudentListTable
          students={filteredStudents}
          loading={loading}
          error={error}
        />
      </div>
    </div>
  );
}
