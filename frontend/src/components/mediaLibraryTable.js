import React, { useEffect, useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import "../css/mediaLibraryTable.css";
import "../css/studentListTable.css";
import SuccessMessage from "../components/successMessage.js";

const API_BASE = process.env.REACT_APP_API_BASE;
// MediaLibraryTable component for displaying media library courses
export default function MediaLibraryTable() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");
  const [successMsg, setSuccessMsg] = useState({ show: false, text: "" });
  const [editingStatusId, setEditingStatusId] = useState(null);
  const [visibleCount, setVisibleCount] = useState(7);
  const dropdownRef = useRef(null); // <-- add ref
  const navigate = useNavigate();
// Fetch media library data on component mount
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const { data } = await axios.get(`${API_BASE}/api/course/library-lite`);
        if (alive) setRows(Array.isArray(data) ? data : []);
      } catch (e) {
        if (alive)
          setErr(
            e?.response?.data?.message || e.message || "Failed to load courses"
          );
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  // Close dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(e) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setEditingStatusId(null);
      }
    }

    if (editingStatusId !== null) {
      document.addEventListener("mousedown", handleClickOutside);
    } else {
      document.removeEventListener("mousedown", handleClickOutside);
    }

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [editingStatusId]);
// Format last accessed date
  function formatLastAccessed(dateStr) {
    if (!dateStr) return "—";
    const updated = new Date(dateStr);
    const now = new Date();

    const diffMs = now - updated;
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

    if (diffDays === 0) return "Today";
    if (diffDays === 1) return "Yesterday";
    return `${diffDays} Days Ago`;
  }
// Navigate to course edit page
  const goToEdit = (courseId) => navigate(`/edit-course?id=${courseId}`);
// Toggle course status between Active and Inactive
  const toggleStatus = async (course) => {
    const newStatus = course.status === "Active" ? "Inactive" : "Active";
    try {
      await axios.put(`${API_BASE}/api/course/${course.id}/status`, {
        status: newStatus,
      });
      setRows((prev) =>
        prev.map((r) => (r.id === course.id ? { ...r, status: newStatus } : r))
      );
      setSuccessMsg({
        show: true,
        text: `“${course.name}” status updated to ${newStatus}.`,
      });
      setEditingStatusId(null);
    } catch (e) {
      console.error("Failed to update status:", e);
      setErr("Failed to update status. Please try again.");
    }
  };
// Handle "View More Courses" button click
  const handleViewMore = () => {
    setVisibleCount((prev) => Math.min(prev + 10, rows.length));
  };

  const visibleRows = rows.slice(0, visibleCount);
  const hasMore = visibleCount < rows.length;

  return (
    <div className="media-library-table-wrapper">
      <SuccessMessage
        show={successMsg.show}
        message={successMsg.text}
        onClose={() => setSuccessMsg({ show: false, text: "" })}
      />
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
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr>
                  <td colSpan={6} style={{ textAlign: "center", padding: 16 }}>
                    Loading…
                  </td>
                </tr>
              )}

              {!!err && !loading && (
                <tr>
                  <td colSpan={6} style={{ color: "#b91c1c", padding: 16 }}>
                    {err}
                  </td>
                </tr>
              )}

              {!loading &&
                !err &&
                visibleRows.map((r) => (
                  <tr key={r.id}>
                    <td className="course-col">
                      <span
                        className="course-name clickable"
                        role="button"
                        tabIndex={0}
                        onClick={() => goToEdit(r.id)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ")
                            goToEdit(r.id);
                        }}
                        title="Click to edit course"
                      >
                        {r.name}
                      </span>
                    </td>
                    <td className="center-col">{r.studentsEnrolled}</td>
                    <td className="center-col">
                      <div
                        className="status-wrapper"
                        ref={editingStatusId === r.id ? dropdownRef : null}
                      >
                        <span className="status-text">{r.status}</span>
                        <button
                          className="status-edit-btn"
                          onClick={() =>
                            setEditingStatusId(
                              editingStatusId === r.id ? null : r.id
                            )
                          }
                          title="Edit Status"
                        >
                          <span className="material-symbols-outlined">
                            edit
                          </span>
                        </button>

                        {editingStatusId === r.id && (
                          <div className="status-dropdown">
                            <button onClick={() => toggleStatus(r)}>
                              Set{" "}
                              {r.status === "Active" ? "Inactive" : "Active"}
                            </button>
                          </div>
                        )}
                      </div>
                    </td>
                    <td className="center-col">
                      {r.updatedAt ? formatLastAccessed(r.updatedAt) : "—"}
                    </td>
                    <td className="version-col">
                      {r.version != null ? `${r.version}.0` : "—"}
                    </td>
                  </tr>
                ))}

              {!loading && !err && rows.length === 0 && (
                <tr>
                  <td colSpan={6} style={{ textAlign: "center", padding: 16 }}>
                    No courses yet.
                  </td>
                </tr>
              )}

              {hasMore && (
                <tr>
                  <td colSpan={6}>
                    <div className="button-container">
                      <button
                        type="button"
                        onClick={handleViewMore}
                        aria-label="View more courses"
                      >
                        View More Courses
                      </button>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
