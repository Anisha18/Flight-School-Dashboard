//import { useRef, useEffect, useState } from "react";
import React from "react";
import "../css/studentToolBar.css";
// StudentToolBar component for the student dashboard
export default function StudentToolBar({
  searchTerm,
  onSearchChange,
  selectedFilter,
  onFilterChange,
  totalStudents,
  onAddStudent,
  onAllocateStudent,
}) {
  // Handle tag click for filtering
  const handleTagClick = (tag) => {
    if (selectedFilter === tag) {
      onFilterChange(null);
    } else {
      onFilterChange(tag);
    }
  };

  return (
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
          Student Dashboard
        </h3>
      </div>

      <div className="toolbar-container">
        <div
          className="toolbar-section bordered-section"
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
                  onClick={() => handleTagClick(tag)}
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
                onChange={(e) => onSearchChange(e.target.value)}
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

        <div className="toolbar-section bordered-section">
          <div className="section-content">
            <span className="section-label">Total Enrolled Students</span>
            <span
              className="section-value"
              style={{ fontSize: "40px", fontWeight: "700" }}
            >
              {totalStudents}
            </span>
          </div>
        </div>

        <div
          className="toolbar-section bordered-section hoverable-section"
          onClick={onAllocateStudent}
          style={{ cursor: "pointer" }}
        >
          <div className="section-content">
            <span className="section-label">Student Groups</span>
            <span
              className="section-value "
              style={{ fontSize: "20px", padding: "12px 20px" }}
            >
              Allocate Student
            </span>
          </div>
        </div>

        <div
          className="toolbar-section bordered-section hoverable-section"
          onClick={onAddStudent} // <-- Add this
          style={{ cursor: "pointer" }} // optional: show pointer on hover
        >
          <div className="section-content">
            <span className="section-label">Add New Students</span>
            <span
              className="section-value"
              style={{ fontSize: "20px", padding: "12px 20px" }}
            >
              New Enrollments
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
