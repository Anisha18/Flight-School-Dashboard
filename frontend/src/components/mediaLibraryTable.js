import React from "react";
import "../css/mediaLibraryTable.css";
import "../css/studentListTable.css";

export default function MediaLibraryTable() {
  const courses = [
    {
      name: "RPL Preflight Briefs",
      students: 18,
      status: "Active",
      lastAccessed: "2 Days Ago",
      version: "2.0",
    },
    {
      name: "MECIR Refresher",
      students: 3,
      status: "Active",
      lastAccessed: "Today",
      version: "1.0",
    },
    {
      name: "PPL Refresher",
      students: 0,
      status: "Active",
      lastAccessed: "34 Days Ago",
      version: "2.0",
    },
    {
      name: "Instructor Rating",
      students: 2,
      status: "Active",
      lastAccessed: "7 Days Ago",
      version: "3.0",
    },
  ];

  return (
    <div className="media-library-table-wrapper">
      <div className="student-table-container">
        <div className="student-table-scroll">
          <table className="student-table">
            <thead>
            <tr>
              <th className="table-header">Course</th>
              <th className="table-header">Students Enrolled</th>
              <th className="table-header">Status</th>
              <th className="table-header">Last Accessed</th>
              <th className="table-header">Version</th>
              <th
                className="table-header delete-col"
                aria-label="Delete column"
              ></th>
            </tr>
          </thead>
          <tbody>
            {courses.map((course, index) => (
              <tr key={index}>
                <td>{course.name}</td>
                <td>{course.students}</td>
                <td>{course.status}</td>
                <td>{course.lastAccessed}</td>
                <td>{course.version}</td>
                <td className="delete-col">
                  <button className="delete-btn" aria-label="Delete course">
                    ×
                  </button>
                </td>
              </tr>
            ))}
            <tr>
              <td colSpan={6}>
                <div className="button-container">
                  <button type="button">View More</button>
                </div>
              </td>
            </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
