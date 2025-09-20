import React, { useEffect, useMemo, useState } from "react";
import axios from "axios";

const API_BASE = process.env.REACT_APP_API_BASE;

export default function AddStudentToGroup({
  visible,
  onClose,
  groupId,
  groupName,
  existingMemberIds = [],        // array of userIds already in the group
  onAdded,                       // callback(newUser) => void
}) {
  const [allStudents, setAllStudents] = useState([]);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState(null);
  const [busy, setBusy] = useState(false);
  const [banner, setBanner] = useState("");

  // load all students each time modal opens
  useEffect(() => {
    if (!visible) return;
    setQuery("");
    setSelected(null);
    setBanner("");
    setBusy(false);

    const load = async () => {
      try {
        const { data } = await axios.get(`${API_BASE}/api/students`, {
          timeout: 12000,
        });
        const list = (data?.students || []).map((s) => ({
          _id: s.userId || s._id,
          name: `${(s.firstName || "").trim()} ${(s.lastName || "").trim()}`
            .trim() || "Unknown",
        }));
        setAllStudents(list);
      } catch (e) {
        setBanner("Failed to load students.");
      }
    };
    load();
  }, [visible]);

  // students that are NOT already in the group
  const available = useMemo(() => {
    const taken = new Set((existingMemberIds || []).map(String));
    return allStudents.filter((s) => !taken.has(String(s._id)));
  }, [allStudents, existingMemberIds]);

  // filter by query
  const filtered = useMemo(() => {
    const q = (query || "").toLowerCase().trim();
    if (!q) return available;
    return available.filter((s) => s.name.toLowerCase().includes(q));
  }, [available, query]);

  // clear banner while typing/selecting
  useEffect(() => {
    if (!visible) return;
    setBanner("");
  }, [query, selected, visible]);

  const handleAdd = async () => {
    if (!selected) {
      setBanner("Choose a student from the list.");
      return;
    }
    try {
      setBusy(true);
      await axios.put(
        `${API_BASE}/api/groups/${groupId}/users/${selected._id}`,
        {},
        { timeout: 12000 }
      );

      onAdded?.(selected); // tell parent
      setBusy(false);
      onClose?.();
    } catch (e) {
      const text =
        e?.response?.data?.message || "Failed to add student to group.";
      setBanner(text);
      setBusy(false);
    }
  };

  if (!visible) return null;

  const everyoneAssigned = available.length === 0;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h2>Add student to “{groupName}” group</h2>

        {banner && <div className="ag-alert ag-alert-error">{banner}</div>}

        <div className="field">
          <label className="label">Student</label>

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
                setQuery(e.target.value);
                setOpen(true);
              }}
              onFocus={() => setOpen(true)}
              onBlur={() => setTimeout(() => setOpen(false), 150)}
              disabled={everyoneAssigned}
            />

            {/* Suggestions */}
            {open && !everyoneAssigned && (
              <ul className="suggestion-list">
                {filtered.length === 0 ? (
                  <li className="empty">No matches.</li>
                ) : (
                  filtered.slice(0, 50).map((s) => (
                    <li
                      key={s._id}
                      onMouseDown={() => {
                        setSelected(s);
                        setQuery(s.name);
                        setOpen(false);
                      }}
                    >
                      {s.name}
                    </li>
                  ))
                )}
              </ul>
            )}
          </div>
        </div>

        <div className="actions">
          <button className="btn btn-outline" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button
            className="btn btn-primary"
            onClick={handleAdd}
            disabled={busy || !selected || everyoneAssigned}
          >
            {busy ? "Adding…" : "Add to group"}
          </button>
        </div>
      </div>
    </div>
  );
}
