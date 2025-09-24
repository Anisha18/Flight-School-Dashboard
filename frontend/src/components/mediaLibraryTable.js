import React from "react";
import "../css/mediaLibraryTable.css";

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
    <div className="media-library-card">
      <div className="media-library-table-scroll">
        <table className="media-library-table">
          <thead>
            <tr>
              <th>Course</th>
              <th>Students Enrolled</th>
              <th>Status</th>
              <th>Last Accessed</th>
              <th>Version</th>
              <th className="delete-col" aria-label="Delete column"></th>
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
                <td>
                  <button className="delete-btn" aria-label="Delete course">
                    ×
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="media-library-footer">
        <button className="view-more-btn">View More</button>
      </div>
    </div>
  );
}
