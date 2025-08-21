import { useRef, useEffect, useState } from "react";
import "../css/studentListTable.css";
const mockStudents = [
  {
    id: 1,
    name: "Olivia Thompson",
    mostRecentEnrollment: "RPL",
    group: "RPL Students",
    overallTheoryCompleted: "85%",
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
    name: "David Wilson",
    mostRecentEnrollment: "PPL",
    group: "PPL Students",
    overallTheoryCompleted: "91%",
    weakestArea: "AGK",
    examReadiness: "High",
    mostRecentExamResults: "95%",
  },

  {
    id: 6,
    name: "David Wilson",
    mostRecentEnrollment: "PPL",
    group: "PPL Students",
    overallTheoryCompleted: "91%",
    weakestArea: "Human Factors",
    examReadiness: "High",
    mostRecentExamResults: "91%",
  },

  {
    id: 7,
    name: "David Wilson",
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
    mostRecentEnrollment: "PPL",
    group: "PPL Students",
    overallTheoryCompleted: "91%",
    weakestArea: "Aerodynamics",
    examReadiness: "High",
    mostRecentExamResults: "99%",
  },
];

export default function StudentListTable() {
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

  const tableRef = useRef(null);
  const [columnCount, setColumnCount] = useState(7);

  useEffect(() => {
    if (tableRef.current) {
      const thCount = tableRef.current.querySelectorAll("thead th").length;
      setColumnCount(thCount);
    }
  }, []);

  return (
    <div className="mt-4 bg-white p-6 shadow text-black">
      <div className="flex justify-between items-center mb-4">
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
      {loading ? (
        <div className="text-center py-4">Loading students...</div>
      ) : error ? (
        <div className="text-center py-4 text-red-500">
          Error loading students: {error}
        </div>
      ) : (
        <div
          className="rounded-xl ring-[3px]"
          style={{ border: "3px solid #1271ff", borderRadius: "20px" }}
        >
          <div className="overflow-x-auto rounded-[inherit] p-4 md:p-6">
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
                </tr>
              </thead>
              <tbody>
                {mockStudents.map((student) => (
                  <tr key={student.id} className="border-b border-gray-200">
                    <td className="py-4">
                      <div className="student-info">
                        <div className="student-avatar">
                          {student.name
                            .split(" ")
                            .map((name) => name[0])
                            .join("")
                            .toUpperCase()}
                        </div>
                        <span className="student-name">{student.name}</span>
                      </div>
                    </td>
                    <td className="py-4">{student.mostRecentEnrollment}</td>
                    <td className="py-4">{student.group}</td>
                    <td
                      className={`py-4 ${getCompletionStyle(
                        student.overallTheoryCompleted
                      )}`}
                    >
                      <div className="progress-container">
                        <div className="progress-bar">
                          <div
                            className="progress-fill"
                            style={{ width: student.overallTheoryCompleted }}
                          ></div>
                        </div>
                        <span
                          className={getCompletionStyle(
                            student.overallTheoryCompleted
                          )}
                        >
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
                <tr>
                  <td colSpan={columnCount} className="py-4">
                    <div className="button-container">
                      <button
                        onClick={() => console.log("Navigate more students")}
                      >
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
