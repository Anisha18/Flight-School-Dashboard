import React, { useEffect, useMemo, useState } from "react";
import axios from "axios";
import "../css/addStudentToGroup.css";

const API_BASE = process.env.REACT_APP_API_BASE;
// AddStudentToGroup component for adding a student to a group
export default function AddStudentToGroup({
  visible,
  onClose,
  groupId,
  groupName,
  existingMemberIds = [],
  onAdded,
}) {
  // Component state
  const [allStudents, setAllStudents] = useState([]);
  const [members, setMembers] = useState([]); // [{_id, name}]
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);

  const [selected, setSelected] = useState(null); // a picked option (by name)
  const [needEmail, setNeedEmail] = useState(false); // only when duplicates exist
  const [confirmEmail, setConfirmEmail] = useState("");

  const [busy, setBusy] = useState(false);
  const [banner, setBanner] = useState("");

  // Load all students + current members when opened
  useEffect(() => {
    if (!visible) return;

    setQuery("");
    setOpen(false);
    setSelected(null);
    setNeedEmail(false);
    setConfirmEmail("");
    setBanner("");
// Fetch data
    const load = async () => {
      try {
       // Fetch all students
        const sRes = await axios.get(`${API_BASE}/api/students`, {
          timeout: 15000,
        });
        const list = (sRes.data?.students || []).map((s) => ({
          _id: s.userId || s._id,
          name:
            `${(s.firstName || "").trim()} ${(
              s.lastName || ""
            ).trim()}`.trim() || "Unknown",
          email: (s.email || "").trim(),
        }));
        setAllStudents(list);

        // Fetch current members of the group
        const mRes = await axios.get(`${API_BASE}/api/users-with-groups`, {
          params: { groupId },
          timeout: 15000,
        });
        const mem = (mRes.data || []).map((u) => ({
          _id: u._id,
          name:
            `${(u.firstName || "").trim()} ${(
              u.lastName || ""
            ).trim()}`.trim() || "Unknown",
        }));
        setMembers(mem);
      } catch (e) {
        console.error(e);
        setBanner("Failed to load data.");
      }
    };

    load();
  }, [visible, groupId]);

  // Combine taken IDs from props + we fetched data
  const takenSet = useMemo(() => {
    const set = new Set((existingMemberIds || []).map(String));
    members.forEach((m) => set.add(String(m._id)));
    return set;
  }, [existingMemberIds, members]);

  // Options not already in the group
  const available = useMemo(
    () => allStudents.filter((s) => !takenSet.has(String(s._id))),
    [allStudents, takenSet]
  );

  // Filter list by query (name or email)
  const filtered = useMemo(() => {
    const q = (query || "").toLowerCase().trim();
    if (!q) return available;
    return available.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        (s.email && s.email.toLowerCase().includes(q))
    );
  }, [available, query]);

  const everyoneAssigned = available.length === 0;

  // Clear banner as the user types/changes selections
  useEffect(() => {
    setBanner("");
  }, [query, selected, confirmEmail]);

  // When an option is picked, decide if we need the email confirmation
  const pickStudent = (s) => {
    setSelected(s);
    setQuery(s.name);
    setOpen(false);

    const dupCount = available.filter(
      (x) => x.name.toLowerCase() === s.name.toLowerCase()
    ).length;

    if (dupCount > 1) {
      setNeedEmail(true);
    } else {
      setNeedEmail(false);
      setConfirmEmail("");
    }
  };
// Handle adding the student to the group
  const handleAdd = async () => {
    if (!selected) {
      setBanner("Choose a student from the list.");
      return;
    }

    let finalStudent = selected;

    // If duplicates by name exist, we require email to disambiguate
    if (needEmail) {
      const email = (confirmEmail || "").trim().toLowerCase();
      if (!email) {
        setBanner("Please type the student's email to confirm.");
        return;
      }

      const match = available.find(
        (s) =>
          s.name.toLowerCase() === selected.name.toLowerCase() &&
          (s.email || "").toLowerCase() === email
      );

      if (!match) {
        setBanner(
          `Email doesn’t match any “${selected.name}”. Check the email and try again.`
        );
        return;
      }
      finalStudent = match;
    }
// Proceed to add the student to the group
    try {
      setBusy(true);
      await axios.put(
        `${API_BASE}/api/groups/${groupId}/users/${finalStudent._id}`,
        {},
        { timeout: 15000 }
      );
// Notify parent component
      onAdded?.(finalStudent);
      setBusy(false);
      onClose?.();
    } catch (e) {
      const text =
        e?.response?.data?.message || "Failed to add student to group.";
      setBanner(text);
      setBusy(false);
    }
  };
// Return null if not visible
  if (!visible) return null;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h2>Add student to “{groupName}” group</h2>

        {banner && <div className="ag-alert ag-alert-error">{banner}</div>}

        {/* Student field */}
        <div className="field">
          <label className="label">Student Name</label>
          <div className="combo">
            <input
              className="input"
              placeholder={
                everyoneAssigned
                  ? "All students are already in this group."
                  : "Start typing to search…"
              }
              value={selected ? selected.name : query}
              onChange={(e) => {
                setSelected(null);
                setNeedEmail(false);
                setConfirmEmail("");
                setQuery(e.target.value);
                setOpen(true);
              }}
              onFocus={() => setOpen(true)}
              onBlur={() => setTimeout(() => setOpen(false), 150)}
              disabled={everyoneAssigned}
            />

            {open && !everyoneAssigned && (
              <ul className="suggestion-list">
                {filtered.length === 0 ? (
                  <li className="empty">No matches.</li>
                ) : (
                  filtered.slice(0, 50).map((s) => (
                    <li key={s._id} onMouseDown={() => pickStudent(s)}>
                      {s.name}
                    </li>
                  ))
                )}
              </ul>
            )}
          </div>
        </div>

        {/* Email confirmation only when duplicates exist */}
        {needEmail && (
          <div className="field">
            <label className="label">
              Confirm email for “{selected?.name}”
            </label>
            <input
              className="input"
              placeholder="name@example.com"
              value={confirmEmail}
              onChange={(e) => setConfirmEmail(e.target.value)}
            />
            <div style={{ fontSize: 12, color: "#64748b", marginTop: 6 }}>
              There are multiple students with this name. Enter the email of the
              student you want to add.
            </div>
          </div>
        )}

        <div className="actions">
          <button className="btn btn-outline" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button
            className="btn btn-primary"
            onClick={handleAdd}
            disabled={
              busy ||
              !selected ||
              everyoneAssigned ||
              (needEmail && !confirmEmail.trim())
            }
          >
            {busy ? "Adding…" : "Add to group"}
          </button>
        </div>

        <section className="ag-section ag-section--extra-space">
          <div className="ag-section-title">
            Current members ({members.length})
          </div>

          {members.length === 0 ? (
            // no table when there are no members
            <div className="ag-empty">
              <div className="ag-empty-icon">
                <span className="material-symbols-outlined">group_off</span>
              </div>
              <div className="ag-empty-title">
                No students in this group yet.
              </div>
              <div className="ag-empty-sub">
                Use the search above to add the first member.
              </div>
            </div>
          ) : (
            // Only render the table when there are members
            <div
              className="group-table-outer"
              style={{ border: "1.5px solid #1271ff", borderRadius: 12 }}
            >
              <div
                className="group-table-scroller"
                style={{
                  height: 50 + 56 * Math.min(members.length, 4),
                  maxHeight: 360,
                  overflowY: "auto",
                }}
              >
                <table className="group-table">
                  <thead>
                    <tr>
                      <th>Student</th>
                    </tr>
                  </thead>
                  <tbody>
                    {members.map((m) => (
                      <tr key={m._id}>
                        <td>
                          <div
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: 10,
                            }}
                          >
                            <div
                              style={{
                                width: 32,
                                height: 32,
                                borderRadius: "50%",
                                display: "grid",
                                placeItems: "center",
                                border: "1px solid #e5e7eb",
                                background: "#fff",
                                fontWeight: 600,
                                color: "#334155",
                              }}
                            >
                              {String(m.name || "")
                                .split(" ")
                                .map((n) => n[0])
                                .join("")
                                .slice(0, 2)
                                .toUpperCase()}
                            </div>
                            <span style={{ fontWeight: 600 }}>{m.name}</span>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
