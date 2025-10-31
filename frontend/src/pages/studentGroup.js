// src/pages/studentGroup.js
import React, { useEffect, useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import "../css/studentGroup.css";
import StudentGroupListTable from "../components/studentGroupListTable";
import axios from "axios";
import AddGroup from "../components/addGroup";
import Toast from "../components/toast";
import AddStudentToGroup from "../components/addStudentToGroup";
import SuccessMessage from "../components/successMessage.js";
// Back arrow icon component
const IconBack = () => (
  <span className="material-symbols-outlined">arrow_back</span>
);

const API_BASE = process.env.REACT_APP_API_BASE;
// Convert string to Title Case
function toTitleCase(str = "") {
  return str
    .toLowerCase()
    .split(" ")
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

function mapApiStudent(s) {
  const first = toTitleCase(s.firstName || "");
  const last = toTitleCase(s.lastName || "");
  const name = [first, last].filter(Boolean).join(" ") || "Unknown";
  return { id: s.userId || s._id, name };
}
// Main Student Group component
export default function StudentGroup() {
  const navigate = useNavigate();
  const sliderRef = useRef(null);

  const [students, setStudents] = useState([]);
  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [groupCounts, setGroupCounts] = useState({});
  const [openCreate, setOpenCreate] = useState(false);
  const [successOpen, setSuccessOpen] = useState(false);
  const [editingGroupId, setEditingGroupId] = useState(null);
  const [editedGroupName, setEditedGroupName] = useState("");
  const [toast, setToast] = useState({ message: "", type: "success" });
  const [selectedGroupId, setSelectedGroupId] = useState(null);
  const [selectedGroupName, setSelectedGroupName] = useState(null);
  const [successMsg, setSuccessMsg] = useState({ show: false, text: "" });
  // delete confirmation state
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmTarget, setConfirmTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [confirmError, setConfirmError] = useState("");

  const [showAddToGroup, setShowAddToGroup] = useState(false);
  const [addOpen, setAddOpen] = useState(false);

  const handleBackClick = () => navigate("/students");

  const scrollLeft = () =>
    sliderRef.current?.scrollBy({ left: -200, behavior: "smooth" });
  const scrollRight = () =>
    sliderRef.current?.scrollBy({ left: 200, behavior: "smooth" });
//  Handle clicking on a group to load its students
  const handleGroupClick = async (group) => {
    try {
      setLoading(true);
      setSelectedGroupId(group._id);
      setSelectedGroupName(group.name);

      const response = await axios.get(`${API_BASE}/api/users-with-groups`, {
        params: { groupId: group._id },
        timeout: 10000,
      });

      const studentsList = Array.isArray(response.data) ? response.data : [];
      const mappedStudents = studentsList.map((s) => ({
        id: s._id,
        name: `${s.firstName || ""} ${s.lastName || ""}`.trim() || "Unknown",
        groups: s.groups?.map((g) => g.name).join(", ") || "",
      }));

      setStudents(mappedStudents);
    } catch (e) {
      console.error("Error fetching group students:", e);
      setError("Failed to load group students.");
    } finally {
      setLoading(false);
    }
  };
// Handle showing all students
  const handleShowAllStudents = async () => {
    try {
      setLoading(true);
      setSelectedGroupId(null);
      setSelectedGroupName(null);

      const response = await axios.get(`${API_BASE}/api/students`, {
        timeout: 10000,
      });
      const studentsList = Array.isArray(response.data?.students)
        ? response.data.students
        : [];
      setStudents(studentsList.map(mapApiStudent));
    } catch (e) {
      console.error("Error fetching all students:", e);
      setError("Failed to load students.");
    } finally {
      setLoading(false);
    }
  };

  //refresh data from backend
  const refresh = async (controller) => {
    try {
      setLoading(true);
      setError("");

      const [studentsRes, groupsRes] = await Promise.all([
        axios.get(`${API_BASE}/api/students`, {
          signal: controller?.signal,
          timeout: 10000,
        }),
        axios.get(`${API_BASE}/api/groups`, {
          signal: controller?.signal,
          timeout: 10000,
        }),
      ]);

      const studentsList = Array.isArray(studentsRes.data?.students)
        ? studentsRes.data.students
        : [];
      setStudents(studentsList.map(mapApiStudent));

      const groupsList = Array.isArray(groupsRes.data) ? groupsRes.data : [];
      setGroups(groupsList);

      const counts = {};
// get unassigned count
      const unassignedRes = await axios.get(
        `${API_BASE}/api/groups/unassigned-users`,
        {
          signal: controller?.signal,
          timeout: 10000,
        }
      );
// set unassigned count
      counts.unassigned = Array.isArray(unassignedRes.data)
        ? unassignedRes.data.length
        : 0;

      for (const group of groupsList) {
        try {
          const countRes = await axios.get(
            `${API_BASE}/api/users-with-groups`,
            {
              params: { groupName: group.name },
              signal: controller?.signal,
              timeout: 10000,
            }
          );
          counts[group.name] = Array.isArray(countRes.data)
            ? countRes.data.length
            : 0;
        } catch (e) {
          console.error(`Error getting count for group ${group.name}:`, e);
          counts[group.name] = 0;
        }
      }
      counts.total = studentsList.length;
      setGroupCounts(counts);
    } catch (e) {
      if (e.name !== "CanceledError" && e.name !== "AbortError") {
        console.error(e);
        setError("Failed to load data. Please check the API endpoint.");
      }
    } finally {
      setLoading(false);
    }
  };
    // Initial data load
  useEffect(() => {
    const controller = new AbortController();
    refresh(controller);
    return () => controller.abort();
  }, []);

  // confirm delete modal handlers
  const openDeleteConfirm = (group) => {
    setConfirmTarget(group);
    setConfirmError("");
    setConfirmOpen(true);
  };
  const closeDeleteConfirm = () => {
    if (deleting) return;
    setConfirmOpen(false);
    setConfirmTarget(null);
    setConfirmError("");
  };

  // delete API (users cleanup + group doc)
  const deleteGroupEverywhere = async (group) => {
    await axios.delete(`${API_BASE}/api/groups/${group._id}`, {
      timeout: 15000,
    });
  };
// confirm delete handler
  const handleConfirmDelete = async () => {
    if (!confirmTarget) return;
    setDeleting(true);
    setConfirmError("");

    try {
      await deleteGroupEverywhere(confirmTarget);

      setGroups((prev) => prev.filter((g) => g._id !== confirmTarget._id));
      setGroupCounts((prev) => {
        const copy = { ...prev };
        delete copy[confirmTarget.name];
        return copy;
      });

      if (selectedGroupId === confirmTarget._id) {
        await handleShowAllStudents();
      }

      setSuccessMsg({
        show: true,
        text: `Successfully deleted “${confirmTarget.name}” group`,
      });
      setDeleting(false);
      closeDeleteConfirm();
      refresh();
    } catch (e) {
      console.error("Delete failed:", e);
      setConfirmError(
        e?.response?.data?.message ||
          e?.message ||
          "Failed to delete group. Please try again."
      );
      setDeleting(false);
    }
  };

  return (
    <div className="studentGroup">
      <SuccessMessage
        show={successMsg.show}
        message={successMsg.text}
        onClose={() => setSuccessMsg({ show: false, text: "" })}
      />
      <div className="mainContent">
        {/* Header */}
        <div
          className="header-with-back"
          style={{ display: "flex", alignItems: "center", gap: "20px" }}
        >
          <>
            <button className="back-button" onClick={handleBackClick}>
              <IconBack />
            </button>
          </>

          <>
            <h3
              className="text-xl font-semibold"
              style={{
                fontFamily: "Montserrat, sans-serif",
                fontWeight: 700,
                fontSize: "24px",
                marginTop: "42px",
                marginBottom: "3px",
              }}
            >
              Student Group
            </h3>
          </>
        </div>

        {/* Group list */}
        <div className="group-list-section">
          <div className="group-list-header">
            <h4 className="group-list-title">Group List</h4>
            <button
              className="create-new-group-btn"
              onClick={() => setOpenCreate(true)}
              title="Create New Group"
            >
              Create New Group
            </button>
          </div>

          <div className="groups-slider-container">
            <button
              className="slider-nav-btn left"
              onClick={scrollLeft}
              title="Scroll Left"
            >
              <span className="material-symbols-outlined">chevron_left</span>
            </button>

            <div className="groups-slider" ref={sliderRef}>
              {/* All students */}
              <div
                className={`group-box ${
                  selectedGroupId === null && selectedGroupName === null
                    ? "selected"
                    : ""
                }`}
                onClick={handleShowAllStudents}
              >
                <div className="group-content">
                  <span className="group-label">All Students</span>
                  <span className="group-value">{groupCounts.total || 0}</span>
                </div>
              </div>

              {/* Unassigned students */}
              <div
                className={`group-box ${
                  selectedGroupName === "Unassigned" ? "selected" : ""
                }`}
                onClick={async () => {
                  try {
                    setLoading(true);
                    setSelectedGroupId(null);
                    setSelectedGroupName("Unassigned");

                    const response = await axios.get(
                      `${API_BASE}/api/groups/unassigned-users`,
                      {
                        timeout: 10000,
                      }
                    );

                    const studentsList = Array.isArray(response.data)
                      ? response.data
                      : [];
                    const mappedStudents = studentsList.map((s) => ({
                      id: s._id,
                      name:
                        `${s.firstName || ""} ${s.lastName || ""}`.trim() ||
                        "Unknown",
                      groups: "", // explicitly no groups
                    }));

                    setStudents(mappedStudents);

                    // Update the unassigned count immediately
                    setGroupCounts((prev) => ({
                      ...prev,
                      unassigned: mappedStudents.length,
                    }));
                  } catch (e) {
                    console.error("Error fetching unassigned students:", e);
                    setError("Failed to load unassigned students.");
                  } finally {
                    setLoading(false);
                  }
                }}
              >
                <div className="group-content">
                  <span className="group-label">Unassigned</span>
                  <span className="group-value">
                    {groupCounts.unassigned || 0}
                  </span>
                </div>
              </div>

              {/* Existing groups */}
              {groups.length > 0
                ? groups.map((group) => (
                    <div
                      key={group._id}
                      className={`group-box ${
                        selectedGroupId === group._id ? "selected" : ""
                      }`}
                      onClick={() => handleGroupClick(group)}
                    >
                      <div className="group-content">
                        {editingGroupId === group._id ? (
                          <input
                            type="text"
                            className="group-edit-input"
                            value={editedGroupName}
                            onChange={(e) => setEditedGroupName(e.target.value)}
                            onClick={(e) => e.stopPropagation()}
                            autoFocus
                          />
                        ) : (
                          <span className="group-label">{group.name}</span>
                        )}
                        <span className="group-value">
                          {groupCounts[group.name] || 0}
                        </span>
                      </div>

                      <div className="group-actions">
                        {editingGroupId === group._id ? (
                          <>
                            <button
                              className="group-action-btn save-btn"
                              onClick={async (e) => {
                                e.stopPropagation();
                                const newName = editedGroupName.trim();
                                if (!newName) {
                                  setToast({
                                    message: "Group name cannot be empty.",
                                    type: "error",
                                  });
                                  return;
                                }
                                const nameExists = groups.some(
                                  (g) =>
                                    g._id !== group._id &&
                                    g.name.toLowerCase() ===
                                      newName.toLowerCase()
                                );
                                if (nameExists) {
                                  setToast({
                                    message:
                                      "Group name already exists. Please choose a different name.",
                                    type: "error",
                                  });
                                  return;
                                }

                                // If the name didn't actually change, just exit edit mode.
                                if (
                                  newName.toLowerCase() ===
                                  group.name.toLowerCase()
                                ) {
                                  setEditingGroupId(null);
                                  setEditedGroupName("");
                                  return;
                                }

                                try {
                                  // Update name in backend
                                  await axios.put(
                                    `${API_BASE}/api/groups/${group._id}`,
                                    { name: newName }
                                  );

                                  // Update local groups list
                                  setGroups((prev) =>
                                    prev.map((g) =>
                                      g._id === group._id
                                        ? { ...g, name: newName }
                                        : g
                                    )
                                  );

                                  // Update counts with the new name (move value only when needed)
                                  setGroupCounts((prev) => {
                                    const copy = { ...prev };
                                    if (group.name in prev) {
                                      copy[newName] = prev[group.name];
                                      delete copy[group.name];
                                    }
                                    return copy;
                                  });

                                  // If this group is currently selected, update name and refresh only its students
                                  if (selectedGroupId === group._id) {
                                    setSelectedGroupName(newName);
                                    await handleGroupClick({
                                      _id: group._id,
                                      name: newName,
                                    });
                                  }

                                  setEditingGroupId(null);
                                  setEditedGroupName("");
                                  setSuccessMsg({
                                    show: true,
                                    text: "Group name updated successfully",
                                  });
                                } catch (err) {
                                  console.error("Failed to update group:", err);
                                  alert("Failed to update group name");
                                }
                              }}
                              title="Save Group Name"
                            >
                              <span className="material-symbols-outlined">
                                check
                              </span>
                            </button>
                            <button
                              className="group-action-btn cancel-btn"
                              onClick={(e) => {
                                e.stopPropagation();
                                setEditingGroupId(null);
                                setEditedGroupName("");
                              }}
                              title="Cancel Edit"
                            >
                              <span className="material-symbols-outlined">
                                close
                              </span>
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              className="group-action-btn edit-btn"
                              onClick={(e) => {
                                e.stopPropagation();
                                setEditingGroupId(group._id);
                                setEditedGroupName(group.name);
                              }}
                              title="Edit Group"
                            >
                              <span className="material-symbols-outlined">
                                edit
                              </span>
                            </button>
                            <button
                              className="group-action-btn delete-btn"
                              onClick={(e) => {
                                e.stopPropagation();
                                openDeleteConfirm(group);
                              }}
                              title="Delete Group"
                            >
                              <span className="material-symbols-outlined">
                                delete
                              </span>
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  ))
                : !loading && (
                    <div className="no-groups-message">No groups found</div>
                  )}
            </div>

            <button
              className="slider-nav-btn right"
              onClick={scrollRight}
              title="Scroll Right"
            >
              <span className="material-symbols-outlined">chevron_right</span>
            </button>
          </div>
        </div>

        <StudentGroupListTable
          students={students}
          loading={loading}
          error={error}
          showActionColumn={selectedGroupId !== null}
          selectedGroupName={selectedGroupName}
          selectedGroupId={selectedGroupId}
          //open add-to-group modal
          onAddNewStudents={() => setAddOpen(true)}
          onStudentRemoved={async (studentId, removedFromGroups = []) => {
            // Only remove locally if you are inside a group/unassigned tab
            if (selectedGroupName && selectedGroupName !== "All Students") {
              setStudents((prev) => prev.filter((s) => s.id !== studentId));
            }

            // Update counts
            setGroupCounts((prev) => {
              const copy = { ...prev };
              removedFromGroups.forEach((groupName) => {
                if (copy[groupName] > 0) copy[groupName] -= 1;
              });

              // If the student has no other groups, bump unassigned
              if (removedFromGroups.length > 0) {
                copy.unassigned = (copy.unassigned || 0) + 1;
              }

              // don’t touch copy.total here — backend is source of truth
              return copy;
            });

            // Always refresh Unassigned tile data in the background
            try {
              const res = await axios.get(
                `${API_BASE}/api/groups/unassigned-users`,
                { timeout: 10000 }
              );
              const unassignedList = Array.isArray(res.data)
                ? res.data.map(mapApiStudent)
                : [];
              setGroupCounts((prev) => ({
                ...prev,
                unassigned: unassignedList.length,
              }));

              // If I'm currently on Unassigned tab, update the visible students too
              if (selectedGroupName === "Unassigned") {
                setStudents(unassignedList);
              }
            } catch (e) {
              console.error("Failed to refresh unassigned list:", e);
            }

            // Refresh visible group if needed
            if (
              selectedGroupName &&
              selectedGroupName !== "Unassigned" &&
              selectedGroupName !== "All Students"
            ) {
              const group = groups.find((g) => g.name === selectedGroupName);
              if (group) await handleGroupClick(group);
            }

            // If on All Students → refresh from backend
            if (selectedGroupName === "All Students") {
              await handleShowAllStudents();
            }
          }}
        />
      </div>

      {/* Create group modal */}
      <AddGroup
        visible={openCreate}
        onClose={() => setOpenCreate(false)}
        onSaved={async () => {
          setOpenCreate(false);
          setSuccessOpen(true);
          await refresh();
        }}
        onJumpToGroup={(group) => {
          setOpenCreate(false);
          setSelectedGroupId(group._id);
          handleGroupClick(group);
        }}
      />

      {successOpen && (
        <div
          className="success-modal-backdrop"
          onClick={() => setSuccessOpen(false)}
        >
          <div className="success-modal" onClick={(e) => e.stopPropagation()}>
            <h2>Success!</h2>
            <p>Group successfully created.</p>
            <button className="btn" onClick={() => setSuccessOpen(false)}>
              Close
            </button>
          </div>
        </div>
      )}

      {/* Confirm Delete Modal */}
      {confirmOpen && confirmTarget && (
        <div
          className="confirm-modal-backdrop"
          onClick={closeDeleteConfirm}
          onKeyDown={(e) => {
            if (e.key === "Escape") closeDeleteConfirm();
            if (e.key === "Enter") handleConfirmDelete();
          }}
          tabIndex={-1}
        >
          <div
            className="confirm-modal"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirm-title"
          >
            <div className="confirm-head">
              <div className="confirm-icon" aria-hidden>
                <span className="material-symbols-outlined">warning</span>
              </div>
              <h3 id="confirm-title" className="confirm-title">
                Delete "{confirmTarget.name}" group?
              </h3>
            </div>

            <p className="confirm-body">
              This will remove the <strong>{confirmTarget.name}</strong> group
              from <strong>{groupCounts[confirmTarget.name] || 0}</strong>{" "}
              student(s) and delete the group permanently.
            </p>

            {confirmError && (
              <div className="confirm-error">{confirmError}</div>
            )}

            <div className="confirm-actions">
              <button
                className="btn btn-outline"
                onClick={closeDeleteConfirm}
                disabled={deleting}
              >
                No
              </button>
              <button
                className={`btn btn-danger ${deleting ? "is-busy" : ""}`}
                onClick={handleConfirmDelete}
                disabled={deleting}
              >
                {deleting ? "Deleting…" : "Yes, delete"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add student to group modal */}
      <AddStudentToGroup
        visible={showAddToGroup || addOpen}
        groupId={selectedGroupId}
        groupName={selectedGroupName || ""}
        existingMemberIds={students.map((s) => s.id)}
        existingMembers={students.map((s) => ({ _id: s.id, name: s.name }))}
        onClose={() => {
          setShowAddToGroup(false);
          setAddOpen(false);
        }}
        onAdded={async (newUser) => {
          const mapped = mapApiStudent(newUser);

          if (selectedGroupName && selectedGroupName !== "All Students") {
            // Add to visible list only if on a group/unassigned view
            setStudents((prev) => [...prev, mapped]);
          } else if (selectedGroupName === "All Students") {
            // Always refresh from backend for All Students
            await handleShowAllStudents();
          }

          // Update counts for the selected group (not total)
          setGroupCounts((prev) => {
            const copy = { ...prev };
            const groupName = selectedGroupName || "Unassigned";
            copy[groupName] = (copy[groupName] || 0) + 1;
            // don’t touch copy.total — backend refresh covers it
            return copy;
          });

          // Refresh unassigned list count always
          try {
            const res = await axios.get(
              `${API_BASE}/api/groups/unassigned-users`,
              { timeout: 10000 }
            );
            const unassignedList = Array.isArray(res.data)
              ? res.data.map(mapApiStudent)
              : [];
            setGroupCounts((prev) => ({
              ...prev,
              unassigned: unassignedList.length,
            }));
          } catch (e) {
            console.error("Failed to refresh unassigned list:", e);
          }

          // Refresh the visible group table
          if (
            selectedGroupId &&
            selectedGroupName &&
            selectedGroupName !== "All Students"
          ) {
            await handleGroupClick({
              _id: selectedGroupId,
              name: selectedGroupName,
            });
          } else if (selectedGroupName === "All Students") {
            await handleShowAllStudents();
          } else {
            await refresh();
          }

          // Show success message
          const pretty =
            `${newUser.firstName || ""} ${newUser.lastName || ""}`.trim() ||
            "Student";
          setSuccessMsg({
            show: true,
            text: `Added ${pretty} to “${selectedGroupName}”`,
          });

          // Close modal
          setShowAddToGroup(false);
          setAddOpen(false);
        }}
      />

      <Toast
        message={toast.message}
        type={toast.type}
        onClose={() => setToast({ message: "", type: "success" })}
      />
    </div>
  );
}
