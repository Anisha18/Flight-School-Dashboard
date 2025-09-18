import { useRef, useEffect, useState } from "react";
import "../css/studentGroupListTable.css";

export default function StudentGroupListTable({
  students = [],
  loading = false,
  error = "",
  showActionColumn = false,
  selectedGroupName = null,
}) {
  const tableRef = useRef(null);
  const [columnCount, setColumnCount] = useState(1);
  const [visibleCount, setVisibleCount] = useState(6);

  useEffect(() => {
    if (tableRef.current) {
      const thCount = tableRef.current.querySelectorAll("thead th").length;
      setColumnCount(thCount || 1);
    }
  }, []);

  useEffect(() => {
    setVisibleCount(6);
  }, [students]);

  const handleViewMore = () => {
    setVisibleCount((n) => Math.min(n + 10, students.length));
  };

  // normalize students so we always have id + name
  const visibleStudents = students.slice(0, visibleCount).map((s) => ({
    ...s,
    id: s.userId || s._id || s.id,
    name: s.name || `${s.firstName || ""} ${s.lastName || ""}`.trim(),
  }));

  const hasMore = visibleCount < students.length;

  return (
    <div className="mt-4 bg-white p-6 shadow text-black">
      {loading ? (
        <div className="text-center py-6">Loading students...</div>
      ) : error ? (
        <div className="text-center py-6 text-red-600">{error}</div>
      ) : (
        <>
          {selectedGroupName && (
            <h4 className="group-table-title-sgp">
              {selectedGroupName} Group List
            </h4>
          )}
          <div
            className="rounded-xl ring-[3px] student-table-container-sgp"
            style={{ border: "1.5px solid #1271ff", borderRadius: "20px" }}
          >
            <div className="student-table-scroll-sgp rounded-[inherit] p-4 md:p-6">
              <table
                ref={tableRef}
                className="student-table-sgp w-full text-left"
              >
                <thead>
                  <tr>
                    <th
                      className="table-header-sgp text-left py-4 "
                      style={{ paddingLeft: "60px" }}
                    >
                      Student
                    </th>
                    {showActionColumn && (
                      <th className="table-header-sgp text-right py-4">
                        <button
                          className="add-new-students-btn-sgp"
                          onClick={() =>
                            console.log("Add new students clicked")
                          }
                          title="Add New Students"
                        >
                          Add New Students
                        </button>
                      </th>
                    )}
                  </tr>
                </thead>
                <tbody>
                  {visibleStudents.map((student) => (
                    <tr key={student.id} className="border-b border-gray-200">
                      <td className="py-4">
                        <div className="student-info-sgp">
                          <div className="student-avatar-sgp">
                            {String(student.name || "")
                              .split(" ")
                              .map((n) => n[0])
                              .join("")
                              .toUpperCase()}
                          </div>
                          <span className="student-name-sgp">
                            {student.name}
                          </span>
                        </div>
                      </td>
                      {showActionColumn && (
                        <td className="py-4">
                          <div className="group-assignment-sgp">
                            <button
                              className="remove-button-sgp"
                              onClick={() =>
                                console.log(
                                  "Remove student from group:",
                                  student.name
                                )
                              }
                              title="Remove from Group"
                            >
                              Remove
                            </button>
                          </div>
                        </td>
                      )}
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
                      <td colSpan={2} className="py-4">
                        <div className="button-container-sgp">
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
        </>
      )}
    </div>
  );
}
