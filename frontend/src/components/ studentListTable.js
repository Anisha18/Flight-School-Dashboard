import { useRef, useEffect, useState } from "react";
import "../css/studentListTable.css";

<<<<<<< HEAD
export default function StudentListTable({ students = [] }) {
  const loading = false; // Static for now
  const error = null; // Static for now

  const getExamReadinessStyle = (readiness) => {
    switch (readiness) {
      case "Ready":
        return "text-green-600 font-semibold";
      case "In Progress":
        return "text-yellow-600 font-semibold";
      case "Needs Review":
        return "text-red-600 font-semibold";
      default:
        return "text-gray-600";
    }
  };

  const getCompletionStyle = (percentage) => {
    const numValue = parseInt(percentage);
    if (numValue >= 90) return "text-green-600 font-semibold";
    if (numValue >= 75) return "text-yellow-600 font-semibold";
    return "text-red-600 font-semibold";
  };

=======
export default function StudentListTable({ students = [], loading = false, error = "" }) {
>>>>>>> fe35b2d5a96717a133d0c2df613cda121d634602
  const tableRef = useRef(null);
  const [columnCount, setColumnCount] = useState(7);

  useEffect(() => {
    if (tableRef.current) {
      const thCount = tableRef.current.querySelectorAll("thead th").length;
<<<<<<< HEAD
      setColumnCount(thCount);
    }
  }, []);

  return (
    <div className="mt-4 bg-white p-6 shadow text-black">
      <div className="flex justify-between items-center mb-4"></div>
      {loading ? (
        <div className="text-center py-4">Loading students...</div>
      ) : error ? (
        <div className="text-center py-4 text-red-500">
          Error loading students: {error}
        </div>
=======
      setColumnCount(thCount || 7);
    }
  }, []);

  const getExamReadinessStyle = (readiness) => {
    switch (String(readiness)) {
      case "Ready":
      case "High":
        return "text-green-600 font-semibold";
      case "In Progress":
      case "Moderate":
        return "text-yellow-600 font-semibold";
      case "Needs Review":
      case "Low":
        return "text-red-600 font-semibold";
      default:
        return "text-gray-600";
    }
  };

  return (
    <div className="mt-4 bg-white p-6 shadow text-black">
      {loading ? (
        <div className="text-center py-6">Loading students...</div>
      ) : error ? (
        <div className="text-center py-6 text-red-600">{error}</div>
>>>>>>> fe35b2d5a96717a133d0c2df613cda121d634602
      ) : (
        <div
          className="rounded-xl ring-[3px] student-table-container"
          style={{ border: "1.5px solid #1271ff", borderRadius: "20px" }}
        >
          <div className="student-table-scroll rounded-[inherit] p-4 md:p-6">
<<<<<<< HEAD
            <table className="student-table w-full text-left">
              <thead>
                <tr className="">
                  <th className="table-header text-left py-4">Student</th>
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
=======
            <table ref={tableRef} className="student-table w-full text-left">
              <thead>
                <tr>
                  <th className="table-header text-left py-4">Student</th>
                  <th className="table-header text-left py-4">Most Recent Enrollment</th>
                  <th className="table-header text-left py-4">Group</th>
                  <th className="table-header text-left py-4">Overall Theory Completed</th>
                  <th className="table-header text-left py-4">Weakest Area</th>
                  <th className="table-header text-left py-4">Exam Readiness</th>
                  <th className="table-header text-left py-4">Most Recent Exam Results</th>
>>>>>>> fe35b2d5a96717a133d0c2df613cda121d634602
                </tr>
              </thead>
              <tbody>
                {students.map((student) => (
                  <tr key={student.id} className="border-b border-gray-200">
                    <td className="py-4">
                      <div className="student-info">
                        <div className="student-avatar">
<<<<<<< HEAD
                          {student.name
                            .split(" ")
                            .map((name) => name[0])
=======
                          {String(student.name || "")
                            .split(" ")
                            .map((n) => n[0])
>>>>>>> fe35b2d5a96717a133d0c2df613cda121d634602
                            .join("")
                            .toUpperCase()}
                        </div>
                        <span className="student-name">{student.name}</span>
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
<<<<<<< HEAD
                          ></div>
                        </div>
                        <span className="py-4">
                          {student.overallTheoryCompleted}
                        </span>
                      </div>
                    </td>
                    <td className="py-4">{student.weakestArea}</td>
                    <td className={"py-4"}>{student.examReadiness}</td>
                    <td className="py-4">
                      <span className="exam-results-badge">
                        {student.mostRecentExamResults}
                      </span>
                    </td>
                  </tr>
                ))}
                <tr>
                  <td colSpan={columnCount} className="py-4">
                    <div className="button-container">
                      <button
                        onClick={() => console.log("Navigate more students")}
                      >
=======
                          />
                        </div>
                        <span className="py-4">{student.overallTheoryCompleted}</span>
                      </div>
                    </td>
                    <td className="py-4">{student.weakestArea}</td>
                    <td className={`py-4 ${getExamReadinessStyle(student.examReadiness)}`}>
                      {student.examReadiness}
                    </td>
                    <td className="py-4">
                      <span className="exam-results-badge">{student.mostRecentExamResults}</span>
                    </td>
                  </tr>
                ))}

                {students.length === 0 && (
                  <tr>
                    <td colSpan={columnCount} className="py-8 text-center text-gray-500">
                      No students found.
                    </td>
                  </tr>
                )}

                <tr>
                  <td colSpan={columnCount} className="py-4">
                    <div className="button-container">
                      <button onClick={() => console.log("Navigate more students")}>
>>>>>>> fe35b2d5a96717a133d0c2df613cda121d634602
                        View More Students
                      </button>
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
