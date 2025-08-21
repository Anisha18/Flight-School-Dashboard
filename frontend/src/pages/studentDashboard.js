import React from "react";
import logo from "../assets/AAD_Large_Logo.svg";
import "../css/studentDashboard.css";
import StudentListTable from "../components/ studentListTable";

export default function StudentDashboard() {
  return (
    <div className="studentDashboard">
      {/* <div className="logo-container">
                <img src={logo} alt="logo" />
            </div> */}
      <StudentListTable />
    </div>
  );
}
