import React, { useState } from "react";
import "../css/studentDashboard.css";
import StudentListTable from "../components/ studentListTable";
import StudentToolBar from "../components/studentToolBar";

export default function StudentDashboard() {
  const [searchTerm, setSearchTerm] = useState("");
  const totalStudents = 8;
  return (
    <div className="studentDashboard">
      <StudentToolBar
        searchTerm={searchTerm}
        onSearchChange={setSearchTerm}
        totalStudents={totalStudents}
        onAddStudent={() => console.log("Add new student")}
      />
      <StudentListTable />
    </div>
  );
}
