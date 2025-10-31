import React, { useEffect, useMemo, useState } from "react";
import "../css/addGroup.css";
import axios from "axios";

const API_BASE = process.env.REACT_APP_API_BASE;
// AddGroup component for creating a new student group
export default function AddGroup({ visible, onClose, onSaved, onJumpToGroup }) {
  const [name, setName] = useState("");
  const [creating, setCreating] = useState(false);
  const [errors, setErrors] = useState({});
  const [banner, setBanner] = useState(""); 

  const [groups, setGroups] = useState([]);
  const [users, setUsers] = useState([]);
  const [loadingLists, setLoadingLists] = useState(true);
// Reset state when modal becomes visible
  useEffect(() => {
    if (!visible) return;
    setName("");
    setErrors({});
    setBanner(""); 
    setLoadingLists(true);
// Fetch existing groups and users
    const fetchLists = async () => {
      try {
        const [gRes, uRes] = await Promise.all([
          axios.get(`${API_BASE}/api/groups`, { timeout: 10000 }),
          axios.get(`${API_BASE}/api/users-with-groups`, { timeout: 10000 }),
        ]);
        setGroups(Array.isArray(gRes.data) ? gRes.data : []);
        setUsers(Array.isArray(uRes.data) ? uRes.data : []);
      } catch (e) {
        console.error(e);
      } finally {
        setLoadingLists(false);
      }
    };
    fetchLists();
  }, [visible]);
// Count users in each group
  const counts = useMemo(() => {
    const m = new Map();
    for (const u of users)
      (u.groups || []).forEach((g) => g && m.set(g, (m.get(g) || 0) + 1));
    return m;
  }, [users]);
// Sort groups by user count
  const sortedGroups = useMemo(() => {
    const list = [...groups];
    list.sort((a, b) => (counts.get(b.name) || 0) - (counts.get(a.name) || 0));
    return list;
  }, [groups, counts]);
// Set of duplicate group names for validation
  const dupSet = useMemo(
    () => new Set(groups.map((g) => (g.name || "").toLowerCase().trim())),
    [groups]
  );
// Validate form inputs
  const validate = () => {
    const e = {};
    setBanner("");
    const trimmed = (name || "").trim();

    if (!trimmed) e.name = "Name required";
    else if (trimmed.length < 2 || trimmed.length > 60)
      e.name = "Enter a name between 2 and 60 characters";
    else if (dupSet.has(trimmed.toLowerCase())) {
      
      setBanner("A group with this name already exists");
      
    }

    setErrors(e);
   
    return Object.keys(e).length === 0 && !dupSet.has(trimmed.toLowerCase());
  };
// Handle create button click
  const handleCreate = async (ev) => {
    ev?.preventDefault();
    if (!validate()) return;

    try {
      setCreating(true);
      const { data: saved } = await axios.post(
        `${API_BASE}/api/groups`,
        { name: name.trim() },
        { timeout: 10000 }
      );
      setGroups((prev) => [...prev, saved]);
      onSaved?.(saved);
    } catch (err) {
      const text =
        err?.response?.status === 409
          ? "A group with this name already exists"
          : err?.response?.data?.message || "Failed to create group.";
      setBanner(text); // show server error in banner
    } finally {
      setCreating(false);
    }
  };
// Render AddGroup modal
  if (!visible) return null;
  const needsScroll = sortedGroups.length > 4;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          className="modal-close"
          onClick={onClose}
          aria-label="Close dialog"
        >
          ×
        </button>

        <h2>New Group</h2>

        {/* Top error banner */}
        {banner && <div className="ag-alert ag-alert-error">{banner}</div>}

        <form onSubmit={handleCreate} className="ag-form">
          <div className="field">
            <label className="label">Title</label>
            <input
              className="input"
              placeholder="Eg. Instructor Rating"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (errors.name || banner) {
                  setErrors({});
                  setBanner("");
                }
              }}
              maxLength={60}
              autoFocus
            />
            {/* keep inline hint lightweight */}
            {errors.name && <div className="error">{errors.name}</div>}
          </div>

          <div className="actions">
            <button type="button" className="btn btn-outline" onClick={onClose}>
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={creating}
            >
              {creating ? "Creating..." : "Create"}
            </button>
          </div>
        </form>

        <section className="ag-section ag-section--extra-space">
          <div className="ag-section-title">Current Groups</div>

          <div
            className={`group-table-outer ${needsScroll ? "" : "no-scroll"}`}
          >
            <div className="group-table-scroller">
              <table className="group-table">
                <thead>
                  <tr>
                    <th>Group Name</th>
                    <th className="num">Students Enrolled</th>
                  </tr>
                </thead>
                <tbody>
                  {loadingLists && (
                    <tr>
                      <td colSpan="2">Loading…</td>
                    </tr>
                  )}
                  {!loadingLists && sortedGroups.length === 0 && (
                    <tr>
                      <td colSpan="2">No groups yet.</td>
                    </tr>
                  )}
                  {sortedGroups.map((g) => (
                    <tr key={g._id || g.name}>
                      <td>
                        <span className="ag-name">{g.name}</span>
                      </td>
                      <td className="num">
                        <div className="count-cell">
                          <span className="count-num">
                            {counts.get(g.name) || 0}
                          </span>
                          <button
                            className="icon-btn"
                            onClick={() => {
                              onJumpToGroup?.(g);
                              onClose?.();
                            }}
                            title="Open this group in Student Group page"
                            aria-label="Open group"
                          >
                            <svg
                              width="18"
                              height="18"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                            >
                              <path
                                d="M12 20h9"
                                strokeWidth="2"
                                strokeLinecap="round"
                              />
                              <path
                                d="M16.5 3.5a2.121 2.121 0 1 1 3 3L7 19l-4 1 1-4 12.5-12.5z"
                                strokeWidth="2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                              />
                            </svg>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
