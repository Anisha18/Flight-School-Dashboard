import "../css/assignGroupForStudent.css";
import SuccessMessage from "../components/successMessage.js";
import React, { useEffect, useState } from "react";
import axios from "axios";
import "../css/addStudent.css";
const API_BASE = process.env.REACT_APP_API_BASE;
// AssignGroupForStudent component for assigning groups to a student
export default function AssignGroupForStudent({
  visible,
  onClose,
  onSaved,
  studentId,
  studentName,
  currentGroups = [],
}) {
  // Component state
  const [groupId, setGroupId] = useState("");
  const [groupOpen, setGroupOpen] = useState(false);

  const [msg, setMsg] = useState({ text: "", type: "" });

  const [groups, setGroups] = useState([]);
  const [filteredGroups, setFilteredGroups] = useState([]);
  const [groupSearch, setGroupSearch] = useState("");
  const [modifiedGroups, setModifiedGroups] = useState([]);
  const [successMsg, setSuccessMsg] = useState({ show: false, text: "" });
  const [confirmRemove, setConfirmRemove] = useState({
    visible: false,
    index: null,
    groupName: "",
  });

  // Handle removing a group
  const handleRemoveGroup = (index) => {
    const group = modifiedGroups[index];
    const groupName = typeof group === "string" ? group : group.name;

    setConfirmRemove({
      visible: true,
      index,
      groupName,
    });
  };
// Confirm removal of group
  const confirmRemoveGroup = async () => {
    const group = modifiedGroups[confirmRemove.index];
    const groupId = typeof group === "string" ? null : group._id;

    if (groupId) {
      try {
        await axios.delete(
          `${API_BASE}/api/groups/${groupId}/users/${studentId}`
        );
        const updatedGroups = modifiedGroups.filter(
          (_, i) => i !== confirmRemove.index
        );
        setModifiedGroups(updatedGroups);
        setSuccessMsg({ show: true, text: "Group removed successfully!" });
        setTimeout(() => setMsg({ text: "", type: "" }), 3000);
      } catch (err) {
        console.error(err);
        setMsg({ text: "Failed to remove group.", type: "error" });
      }
    }

    setConfirmRemove({ visible: false, index: null, groupName: "" });
  };
// Cancel removal of group
  const cancelRemoveGroup = () => {
    setConfirmRemove({ visible: false, index: null, groupName: "" });
  };

  // Handle adding a group
  const handleAddGroup = async () => {
    if (groupId && groupSearch) {
      const selectedGroup = groups.find((g) => g._id === groupId);
      if (selectedGroup) {
        const isAlreadyAssigned = modifiedGroups.some((group) => {
          const groupName = typeof group === "string" ? group : group.name;
          return groupName === selectedGroup.name;
        });

        if (!isAlreadyAssigned) {
          try {
            // Call backend to add group
            await axios.put(
              `${API_BASE}/api/groups/${groupId}/users/${studentId}`
            );

            // Update local state
            const updatedGroups = [...modifiedGroups, selectedGroup];
            setModifiedGroups(updatedGroups);
            setGroupId("");
            setGroupSearch("");
            setGroupOpen(false);
            setSuccessMsg({ show: true, text: "Group added successfully!" });
            setTimeout(() => setMsg({ text: "", type: "" }), 3000);
          } catch (err) {
            console.error(err);
            setMsg({ text: "Failed to add group. Try again.", type: "error" });
            // Notify parent
            if (onSaved) onSaved();
          }
        } else {
          setMsg({
            text: "This group is already assigned to the student.",
            type: "error",
          });
          setTimeout(() => setMsg({ text: "", type: "" }), 3000);
        }
      }
    }
  };

  // Reset form and fetch dropdowns whenever modal opens
  useEffect(() => {
    if (!visible) return;

    setGroupId("");
    setGroupSearch("");
    setMsg({ text: "", type: "" });

    // Initialize modifiedGroups with currentGroups
    setModifiedGroups([...currentGroups]);

    const fetchOptions = async () => {
      try {
        const response = await axios.get(`${API_BASE}/api/groups`);
        setGroups(response.data || []);
      } catch (e) {
        setMsg({ text: "Failed to load groups data.", type: "error" });
      }
    };
    fetchOptions();
  }, [visible, currentGroups]);

  if (!visible) return null;

  return (
    <div className="modal-backdrop">
      {/* Success message overlay */}
      <SuccessMessage
        show={successMsg.show}
        message={successMsg.text}
        onClose={() => setSuccessMsg({ show: false, text: "" })}
      />
      <div className="modal">
        <div className="modal-header">
          <h2>{studentName || "Student"}</h2>
          <button className="close-btn" onClick={onClose} title="Close">
            <span className="material-symbols-outlined">close</span>
          </button>
        </div>

        {msg.text && (
          <div
            className={`alert ${
              msg.type === "success" ? "alert-success" : "alert-error"
            }`}
          >
            {msg.text}
          </div>
        )}

        {/* Current Groups Display */}
        <div className="field">
          <label className="label">Current Group Allocation</label>

          {modifiedGroups && modifiedGroups.length > 0 ? (
            <div className="current-groups-list">
              {modifiedGroups.map((group, index) => (
                <div key={index} className="group-item-box">
                  <span className="group-name">
                    {typeof group === "string"
                      ? group
                      : group.name || "Unknown Group"}
                  </span>
                  <button
                    className="remove-group-btn"
                    onClick={() => handleRemoveGroup(index)}
                    title="Remove from group"
                  >
                    Remove from Group
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <div className="no-groups-message">
              No groups currently assigned
            </div>
          )}
        </div>

        {/* Group Dropdown */}
        <div className="field">
          <label className="label">Assign New Group</label>

          <div className="assign-group-container">
            <div className="combo">
              <input
                className="input"
                placeholder="Select or start typing..."
                value={groupSearch}
                onFocus={() => {
                  setFilteredGroups(groups);
                  setGroupOpen(true);
                }}
                onBlur={() => setTimeout(() => setGroupOpen(false), 150)}
                onChange={(e) => {
                  const value = e.target.value;
                  setGroupSearch(value);
                  setGroupId(""); // nothing selected while typing
                  setGroupOpen(true);
                  setFilteredGroups(
                    groups.filter((g) =>
                      g.name.toLowerCase().includes(value.toLowerCase())
                    )
                  );
                }}
              />

              {groupOpen &&
                groupSearch &&
                !groupId &&
                filteredGroups.length === 0 && (
                  <ul className="suggestion-list">
                    <li className="empty">No results found</li>
                  </ul>
                )}

              {groupOpen && filteredGroups.length > 0 && (
                <ul className="suggestion-list">
                  {filteredGroups.map((g) => (
                    <li
                      key={g._id}
                      onMouseDown={() => {
                        setGroupId(g._id);
                        setGroupSearch(g.name);
                        setFilteredGroups([]);
                        setGroupOpen(false);
                      }}
                    >
                      {g.name}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <button
              className="add-group-btn"
              onClick={handleAddGroup}
              disabled={!groupId}
              title="Add to group"
            >
              Add to a Group
            </button>
          </div>
        </div>
        {confirmRemove.visible && (
          <div className="confirm-overlay">
            <div className="confirm-modal">
              <h3 className="confirm-title">
                <span className="confirm-icon" aria-hidden>
                  <span className="material-symbols-outlined">warning</span>
                </span>
                Confirm Removal?
              </h3>
              <p>
                Are you sure you want to remove <strong>{studentName}</strong>{" "}
                from <strong>{confirmRemove.groupName}</strong>?
              </p>
              <div className="confirm-buttons">
                <button className="btn cancel-btn" onClick={cancelRemoveGroup}>
                  Cancel
                </button>
                <button
                  className="btn confirm-btn"
                  onClick={confirmRemoveGroup}
                >
                  Remove
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
