import { useRef, useEffect, useState } from "react";
import "../css/studentGroupListTable.css";
import SuccessMessage from "../components/successMessage.js";
import axios from "axios";
// API base URL from environment variables
const API_BASE = process.env.REACT_APP_API_BASE;
// StudentGroupListTable component for displaying a list of students in a group
export default function StudentGroupListTable({
  students = [],
  loading = false,
  error = "",
  showActionColumn = false,
  selectedGroupName = null,
  selectedGroupId = null,
  onStudentRemoved = null,
  onAddNewStudents = null,
}) {
  // Component state
  const tableRef = useRef(null);
  const [columnCount, setColumnCount] = useState(1);
  const [visibleCount, setVisibleCount] = useState(6);
  const [successMsg, setSuccessMsg] = useState({ show: false, text: "" });
  const [studentList, setStudentList] = useState([]);
  const [msg, setMsg] = useState({ text: "", type: "" });
  const [confirmRemove, setConfirmRemove] = useState({
    visible: false,
    student: null,
  });

  // Initialize studentList from props
  useEffect(() => {
    setStudentList(
      students.map((s) => ({
        ...s,
        id: s.userId || s._id || s.id,
        name: s.name || `${s.firstName || ""} ${s.lastName || ""}`.trim(),
      }))
    );
  }, [students]);
// Determine the number of columns in the table
  useEffect(() => {
    if (tableRef.current) {
      const thCount = tableRef.current.querySelectorAll("thead th").length;
      setColumnCount(thCount || 1);
    }
  }, []);
// Reset visible count when students change
  useEffect(() => {
    setVisibleCount(6);
  }, [students]);
// Handle "View More Students" button click
  const handleViewMore = () => {
    setVisibleCount((n) => Math.min(n + 10, studentList.length));
  };

  // Remove button logic
  const handleRemoveClick = (student) => {
    setConfirmRemove({ visible: true, student });
  };
// Confirm removal of student from group
  const confirmRemoveStudent = async () => {
    const student = confirmRemove.student;
    if (!student || !selectedGroupName) return;

    try {
      await axios.delete(
        `${API_BASE}/api/groups/${selectedGroupId}/users/${student.id}`
      );

      if (typeof onStudentRemoved === "function") {
        onStudentRemoved(student.id, [selectedGroupName]);
      }

      setStudentList((prev) => prev.filter((s) => s.id !== student.id));
      setSuccessMsg({
        show: true,
        text: `${student.name} removed successfully!`,
      });
      setTimeout(() => setMsg({ text: "", type: "" }), 3000);
    } catch (err) {
      console.error(err);
      setMsg({ text: `Failed to remove ${student.name}.`, type: "error" });
    } finally {
      setConfirmRemove({ visible: false, student: null });
    }
  };
// Cancel removal of student from group
  const cancelRemoveStudent = () => {
    setConfirmRemove({ visible: false, student: null });
  };
// Get the list of students to display based on visibleCount
  const visibleStudents = studentList.slice(0, visibleCount);
  const hasMore = visibleCount < studentList.length;
  const hasGroup = Boolean(selectedGroupId); 

  return (
    <div className="mt-4 bg-white p-6 shadow text-black">
      <SuccessMessage
        show={successMsg.show}
        message={successMsg.text}
        onClose={() => setSuccessMsg({ show: false, text: "" })}
      />

      {msg.text && msg.type === "error" && (
        <div className="alert alert-error">{msg.text}</div>
      )}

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
                      className="table-header-sgp text-left py-4"
                      style={{ paddingLeft: "60px" }}
                    >
                      Student
                    </th>
                    {showActionColumn && (
                      <th className="table-header-sgp text-right py-4">
                        <button
                          className="add-new-students-btn-sgp"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (
                              hasGroup &&
                              typeof onAddNewStudents === "function"
                            ) {
                              onAddNewStudents(); // OPEN MODAL
                            }
                          }}
                          title={
                            hasGroup
                              ? `Add students to “${selectedGroupName}”`
                              : "Select a group first"
                          }
                          disabled={!hasGroup} // prevent clicks if no group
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
                              onClick={() => handleRemoveClick(student)}
                              title="Remove from Group"
                            >
                              Remove
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}

                  {studentList.length === 0 && (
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

      {confirmRemove.visible && (
        <div
          className="confirm-modal-backdrop"
          onClick={cancelRemoveStudent}
          tabIndex={-1}
        >
          <div
            className="confirm-modal"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirm-remove-title"
          >
            <div className="confirm-head">
              <div className="confirm-icon" aria-hidden>
                <span className="material-symbols-outlined">warning</span>
              </div>
              <h3 id="confirm-remove-title" className="confirm-title">
                Confirm Removal?
              </h3>
            </div>

            <p className="confirm-body">
              Are you sure you want to remove{" "}
              <strong>{confirmRemove.student?.name}</strong> from{" "}
              <strong>{selectedGroupName}</strong>?
            </p>

            <div className="confirm-actions">
              <button className="btn btn-outline" onClick={cancelRemoveStudent}>
                No
              </button>
              <button className="btn btn-danger" onClick={confirmRemoveStudent}>
                Yes, remove
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
