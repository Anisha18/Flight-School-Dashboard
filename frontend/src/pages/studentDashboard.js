import React, { useState } from "react";
import "../css/studentDashboard.css";
import StudentListTable from "../components/ studentListTable";
import StudentToolBar from "../components/studentToolBar";

const mockStudents = [
  {
    id: 1,
    name: "Olivia Thompson",
    mostRecentEnrollment: "RPL",
    group: "RPL Students",
    overallTheoryCompleted: "100%",
    weakestArea: "Navigation",
    examReadiness: "Moderate",
    mostRecentExamResults: "92%",
  },
  {
    id: 2,
    name: "Emma Wilson",
    mostRecentEnrollment: "PPL",
    group: "PPL Students",
    overallTheoryCompleted: "72%",
    weakestArea: "Weather Systems",
    examReadiness: "High",
    mostRecentExamResults: "78%",
  },

  {
    id: 3,
    name: "Noah Roberts",
    mostRecentEnrollment: "RPL",
    group: "RPL Students",
    overallTheoryCompleted: "94%",
    weakestArea: "Radio Communications",
    examReadiness: "Ready",
    mostRecentExamResults: "89%",
  },
  {
    id: 4,
    name: "Ava Taylor",
    mostRecentEnrollment: "RPL",
    group: "RPL Students",
    overallTheoryCompleted: "68%",
    weakestArea: "Aircraft Systems",
    examReadiness: "High",
    mostRecentExamResults: "65%",
  },
  {
    id: 5,
    name: "Lucy Liu",
    mostRecentEnrollment: "PPL",
    group: "PPL Students",
    overallTheoryCompleted: "91%",
    weakestArea: "AGK",
    examReadiness: "High",
    mostRecentExamResults: "95%",
  },

  {
    id: 6,
    name: "Elizabeth Williams",
    mostRecentEnrollment: "PPL",
    group: "PPL Students",
    overallTheoryCompleted: "91%",
    weakestArea: "Human Factors",
    examReadiness: "High",
    mostRecentExamResults: "91%",
  },

  {
    id: 7,
    name: "Dora Newhouse",
    mostRecentEnrollment: "PPL",
    group: "PPL Students",
    overallTheoryCompleted: "91%",
    weakestArea: "Metrology",
    examReadiness: "Moderate",
    mostRecentExamResults: "95%",
  },

  {
    id: 8,
    name: "David Wilson",
    mostRecentEnrollment: "CPL",
    group: "CPL Students",
    overallTheoryCompleted: "91%",
    weakestArea: "Aerodynamics",
    examReadiness: "High",
    mostRecentExamResults: "99%",
  },
];

export default function StudentDashboard() {
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedFilter, setSelectedFilter] = useState(null);
  const totalStudents = mockStudents.length;

  const getFilteredStudents = () => {
    let filtered = mockStudents;
    if (selectedFilter) {
      filtered = filtered.filter(
        (student) => student.mostRecentEnrollment === selectedFilter
      );
    }
    if (searchTerm) {
      filtered = filtered.filter((student) =>
        student.name.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }
    return filtered;
  };

  const filteredStudents = getFilteredStudents();

  return (
    <div className="studentDashboard">
      <div className="mainContent">
        <StudentToolBar
          searchTerm={searchTerm}
          onSearchChange={setSearchTerm}
          totalStudents={totalStudents}
          selectedFilter={selectedFilter}
          onFilterChange={setSelectedFilter}
          onAddStudent={() => console.log("Add new student")}
        />
        <StudentListTable students={filteredStudents} />
      </div>
    </div>
  );
}
