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
              <th className="table-header course-col">Course</th>
              <th className="table-header center-col">Students Enrolled</th>
              <th className="table-header center-col">Status</th>
              <th className="table-header center-col">Last Accessed</th>
              <th className="table-header version-col">Version</th>
              <th
                className="table-header delete-col"
                aria-label="Actions column"
              ></th>
            </tr>
          </thead>
          <tbody>
            {courses.map((course, index) => (
              <tr key={index}>
                <td className="course-col">{course.name}</td>
                <td className="center-col">{course.students}</td>
                <td className="center-col">{course.status}</td>
                <td className="center-col">{course.lastAccessed}</td>
                <td className="version-col">{course.version}</td>
                <td className="delete-col"></td>
              </tr>
            ))}
            <tr>
              <td colSpan={6}>
                <div className="button-container">
                  <button type="button" aria-label="View more courses">
                    View More Courses
                  </button>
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
