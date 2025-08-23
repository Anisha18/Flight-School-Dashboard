import { useRef, useEffect, useState } from "react";
import React from "react";
import "../css/studentToolBar.css";

export default function StudentToolBar({
  searchTerm,
  onSearchChange,
  selectedFilter,
  onFilterChange,
  totalStudents,
  onAddStudent,
}) {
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
          }}
        >
          Student Dashboard
        </h3>
      </div>

      <div className="toolbar-container">
        <div className="toolbar-section search-section">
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

        <div className="toolbar-section bordered-section">
          <div className="section-content">
            <span className="section-label">Total Enrolled Students</span>
            <span className="section-value" style={{ fontSize: "40px" }}>
              {totalStudents}
            </span>
          </div>
        </div>

        <div className="toolbar-section bordered-section">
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

        <div className="toolbar-section bordered-section">
          <div className="section-content">
            <span className="section-label">Add New Students</span>
            <button
              className="add-student-btn"
              onClick={onAddStudent}
              style={{ fontSize: "20px" }}
            >
              <svg
                className="add-icon"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
                width="16"
                height="16"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 4v16m8-8H4"
                />
              </svg>
              New Enrollments{" "}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
