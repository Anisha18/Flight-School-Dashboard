import { useRef, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import "../css/studentListTable.css";
// StudentListTable component for displaying a list of students
export default function StudentListTable({
  students = [],
  loading = false,
  error = "",
}) {
  const tableRef = useRef(null);
  const navigate = useNavigate();
  const [columnCount, setColumnCount] = useState(7);
  const [visibleCount, setVisibleCount] = useState(6);
  // Determine the number of columns in the table
  useEffect(() => {
    if (tableRef.current) {
      const thCount = tableRef.current.querySelectorAll("thead th").length;
      setColumnCount(thCount || 7);
    }
  }, []);
  // Reset visible count when students change
  useEffect(() => {
    setVisibleCount(6);
  }, [students]);
  // Get CSS class for exam readiness styling
  const getExamReadinessStyle = (readiness) => {
    switch (String(readiness)) {
      case "High":
        return "text-green-600 font-semibold";
      case "Moderate":
        return "text-yellow-600 font-semibold";
      case "Low":
        return "text-red-600 font-semibold";
      default:
        return "text-gray-600";
    }
  };
  // Handle "View More" button click
  const handleViewMore = () => {
    setVisibleCount((n) => Math.min(n + 10, students.length));
  };

  const handleStudentClick = (studentId) => {
    navigate(`/students/${studentId}`);
  };

  // normalize students so we always have id + name
  const visibleStudents = students.slice(0, visibleCount).map((s) => ({
    ...s,
    id: s.userId || s._id || s.id, // ensure we always pass MongoDB ObjectId
    name: s.name || `${s.firstName || ""} ${s.lastName || ""}`.trim(),
  }));
  // Check if there are more students to show
  const hasMore = visibleCount < students.length;

  return (
    <div className="mt-4 bg-white p-6 shadow text-black">
      {loading ? (
        <div className="text-center py-6">Loading students...</div>
      ) : error ? (
        <div className="text-center py-6 text-red-600">{error}</div>
      ) : (
        <div
          className="rounded-xl ring-[3px] student-table-container"
          style={{ border: "1.5px solid #1271ff", borderRadius: "20px" }}
        >
          <div className="student-table-scroll rounded-[inherit] p-4 md:p-6">
            <table ref={tableRef} className="student-table w-full text-left">
              <thead>
                <tr>
                  <th
                    className="table-header text-left py-4"
                    style={{ paddingLeft: "60px" }}
                  >
                    Student
                  </th>
                  <th className="table-header text-left py-4">
                    Most Recent Enrollment
                  </th>
                  <th className="table-header text-left py-4">Group</th>
                  <th className="table-header text-left py-4">
                    Overall Theory Completed
                  </th>
                  <th className="table-header text-left py-4">Weakest Area</th>
                  <th className="table-header text-left py-4">
                    Exam Readiness
                  </th>
                  <th className="table-header text-left py-4">
                    Most Recent Exam Results
                  </th>
                </tr>
              </thead>
              <tbody>
                {visibleStudents.map((student) => (
                  <tr key={student.id} className="border-b border-gray-200">
                    <td className="py-4">
                      <div className="student-info">
                        <div className="student-avatar">
                          {String(student.name || "")
                            .split(" ")
                            .map((n) => n[0])
                            .join("")
                            .toUpperCase()}
                        </div>
                        <span
                          className="student-name clickable"
                          onClick={() => handleStudentClick(student.id)}
                          title="Click to view student details"
                        >
                          {student.name}
                        </span>
                      </div>
                    </td>
                    <td className="py-4">{student.mostRecentEnrollment}</td>
                    <td className="py-4">{student.group}</td>
                    <td className="py-4">
                      <div className="progress-container">
                        <div className="progress-bar">
                          <div
                            className="progress-fill"
                            style={{ width: student.overallTheoryCompleted }}
                          />
                        </div>
                        <span className="py-4">
                          {student.overallTheoryCompleted}
                        </span>
                      </div>
                    </td>
                    <td className="py-4">{student.weakestArea}</td>
                    <td
                      className={`py-4 ${getExamReadinessStyle(
                        student.examReadiness
                      )}`}
                    >
                      {student.examReadiness}
                    </td>
                    <td className="py-4">
                      <span className="exam-results-badge">
                        {student.mostRecentExamResults}
                      </span>
                    </td>
                  </tr>
                ))}

                {students.length === 0 && (
                  <tr>
                    <td
                      colSpan={columnCount}
                      className="py-8 text-center text-gray-500"
                    >
                      No students found.
                    </td>
                  </tr>
                )}

                {hasMore && (
                  <tr>
                    <td colSpan={columnCount} className="py-4">
                      <div className="button-container">
                        <button
                          type="button"
                          onClick={handleViewMore}
                          aria-label="View more students"
                        >
                          View More Students
                        </button>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
