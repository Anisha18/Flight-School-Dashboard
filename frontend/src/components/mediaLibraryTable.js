import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";   
import axios from "axios";
import "../css/mediaLibraryTable.css";
import "../css/studentListTable.css";

const API_BASE = process.env.REACT_APP_API_BASE;

export default function MediaLibraryTable() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");
  const [editingStatusId, setEditingStatusId] = useState(null);
  const [visibleCount, setVisibleCount] = useState(7); // <-- visible rows
  const navigate = useNavigate();

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const { data } = await axios.get(`${API_BASE}/api/course/library-lite`);
        if (alive) setRows(Array.isArray(data) ? data : []);
      } catch (e) {
        if (alive) setErr(e?.response?.data?.message || e.message || "Failed to load courses");
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => { alive = false; };
  }, []);

  // Utility function to format last accessed
  function formatLastAccessed(dateStr) {
    if (!dateStr) return "—";
    const updated = new Date(dateStr);
    const now = new Date();

    const diffMs = now - updated; // milliseconds difference
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

    if (diffDays === 0) return "Today";
    if (diffDays === 1) return "Yesterday";
    return `${diffDays} Days Ago`;
  }

  const goToEdit = (courseId) => navigate(`/edit-course?id=${courseId}`);

  const toggleStatus = async (course) => {
    const newStatus = course.status === "Active" ? "Inactive" : "Active";
    try {
      await axios.put(`${API_BASE}/api/course/${course.id}/status`, { status: newStatus });
      setRows((prev) => prev.map((r) => (r.id === course.id ? { ...r, status: newStatus } : r)));
      setEditingStatusId(null);
    } catch (e) {
      console.error("Failed to update status:", e);
      alert("Failed to update status. Please try again.");
    }
  };

  const handleViewMore = () => {
    setVisibleCount((prev) => Math.min(prev + 10, rows.length));
  };

  const visibleRows = rows.slice(0, visibleCount);
  const hasMore = visibleCount < rows.length;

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
                <th className="table-header delete-col" aria-label="Actions column"></th>
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr><td colSpan={6} style={{ textAlign: "center", padding: 16 }}>Loading…</td></tr>
              )}

              {!!err && !loading && (
                <tr><td colSpan={6} style={{ color: "#b91c1c", padding: 16 }}>{err}</td></tr>
              )}

              {!loading && !err && visibleRows.map((r) => (
                <tr key={r.id}>
                  <td className="course-col">
                    <span
                      className="course-name clickable"
                      role="button"
                      tabIndex={0}
                      onClick={() => goToEdit(r.id)}
                      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") goToEdit(r.id); }}
                      title="Click to edit course"
                    >
                      {r.name}
                    </span>
                  </td>
                  <td className="center-col">{r.studentsEnrolled}</td>
                  <td className="center-col">
                    <div className="status-wrapper">
                      <span className="status-text">{r.status}</span>
                      <button
                        className="status-edit-btn"
                        onClick={() => setEditingStatusId(editingStatusId === r.id ? null : r.id)}
                        title="Edit Status"
                      >
                        <span className="material-symbols-outlined">edit</span>
                      </button>

                      {editingStatusId === r.id && (
                        <div className="status-dropdown">
                          <button onClick={() => toggleStatus(r)}>
                            Set {r.status === "Active" ? "Inactive" : "Active"}
                          </button>
                        </div>
                      )}
                    </div>
                  </td>
                  <td className="center-col">{r.updatedAt ? formatLastAccessed(r.updatedAt) : "—"}</td>
                  <td className="version-col">{r.version != null ? `${r.version + 1}.0` : "—"}</td>
                  <td className="delete-col"></td>
                </tr>
              ))}

              {!loading && !err && rows.length === 0 && (
                <tr><td colSpan={6} style={{ textAlign: "center", padding: 16 }}>No courses yet.</td></tr>
              )}

              {hasMore && (
                <tr>
                  <td colSpan={6}>
                    <div className="button-container">
                      <button type="button" onClick={handleViewMore} aria-label="View more courses">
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
