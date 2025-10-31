import React, { useEffect, useState } from "react";
import axios from "axios";
import "../css/addStudent.css";

const API_BASE = process.env.REACT_APP_API_BASE;
// simple alpha-only regex
const NAME_RX = /^[A-Za-z]+$/;

export default function AddStudent({ visible, onClose, onSaved }) {
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [dob, setDob] = useState("");
  const [groupId, setGroupId] = useState("");
  const [instructorId, setInstructorId] = useState("");
  const [groupOpen, setGroupOpen] = useState(false);
  const [instrOpen, setInstrOpen] = useState(false);

  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState(null);

  const [groups, setGroups] = useState([]);
  const [filteredGroups, setFilteredGroups] = useState([]);
  const [groupSearch, setGroupSearch] = useState("");
// Instructor dropdown stateq
  const [instructors, setInstructors] = useState([]);
  const [filteredInstructors, setFilteredInstructors] = useState([]);
  const [instructorSearch, setInstructorSearch] = useState("");
// Reset form when modal becomes visible
  useEffect(() => {
    if (!visible) return;

    setFirstName("");
    setLastName("");
    setEmail("");
    setDob("");
    setGroupId("");
    setInstructorId("");
    setGroupSearch("");
    setInstructorSearch("");
    setErrors({});
    setMsg(null);
// Fetch groups and instructors for dropdowns
    const fetchOptions = async () => {
      try {
        const [g, i] = await Promise.all([
          axios.get(`${API_BASE}/api/groups`),
          axios.get(`${API_BASE}/api/instructors`),
        ]);
        setGroups(g.data || []);
        setInstructors(i.data || []);
      } catch (e) {
        setMsg("Failed to load dropdown data.");
      }
    };
    fetchOptions();
  }, [visible]);

  if (!visible) return null;
// Validate form inputs
  const validate = () => {
    const e = {};
    if (!firstName.trim()) e.firstName = "First name required";
    else if (!NAME_RX.test(firstName.trim()))
      e.firstName = "Only letters are allowed";
    if (!lastName.trim()) e.lastName = "Last name required";
    else if (!NAME_RX.test(lastName.trim()))
      e.lastName = "Only letters are allowed";

    if (!email.trim()) e.email = "Email required";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
      e.email = "Invalid email";

    if (!dob) e.dob = "Date of birth required";
    else if (new Date(dob) > new Date())
      e.dob = "Date of birth cannot be in the future";

    if (!groupId) e.groupId = "Select a group";
    if (!instructorId) e.instructorId = "Select an instructor";

    setErrors(e);
    return Object.keys(e).length === 0;
  };
// Handle save button click
  const handleSave = async () => {
    if (!validate()) return;

    setLoading(true);
    setMsg(null);

    try {
      const payload = {
        firstName,
        lastName,
        email,
        dob,
        groupId,
        instructorId,
      };
      await axios.post(`${API_BASE}/api/user`, payload);
      onSaved();
    } catch (err) {
      const text = err?.response?.data?.message || "Failed to add student.";
      setMsg(text);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-backdrop">
      <div className="modal">
        <h2>Add New Student</h2>

        {msg && <div className="alert alert-error">{msg}</div>}

        <div className="row">
          <div className="field">
            <label className="label" htmlFor="firstName-input">
              First Name
            </label>
            <input
              id="firstName-input"
              className="input"
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              placeholder="e.g., John"
            />
            {errors.firstName && (
              <div className="error">{errors.firstName}</div>
            )}
          </div>
          <div className="field">
            <label className="label" htmlFor="lastName-input">
              Last Name
            </label>
            <input
              id="lastName-input"
              className="input"
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              placeholder="e.g., Blair"
            />
            {errors.lastName && <div className="error">{errors.lastName}</div>}
          </div>
        </div>

        <div className="field">
          <label className="label" htmlFor="email-input">
            Email
          </label>
          <input
            id="email-input"
            className="input"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="e.g., jblair@gmail.com"
          />
          {errors.email && <div className="error">{errors.email}</div>}
        </div>

        <div className="field">
          <label className="label" htmlFor="dob-input">
            Date of Birth
          </label>
          <input
            id="dob-input"
            className="input"
            type="date"
            value={dob}
            onChange={(e) => setDob(e.target.value)}
          />
          {errors.dob && <div className="error">{errors.dob}</div>}
        </div>

        {/* Group Dropdown */}
        <div className="field">
          <label className="label" htmlFor="group-search">
            Assign to Group
          </label>

          <div className="combo">
            <input
              id="group-search"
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

          {errors.groupId && <div className="error">{errors.groupId}</div>}
        </div>

        {/* Instructor Dropdown */}
        <div className="field">
          <label className="label" htmlFor="instructor-search">
            Assign to Instructor
          </label>

          <div className="combo">
            <input
              id="instructor-search"
              className="input"
              placeholder="Select or start typing..."
              value={instructorSearch}
              onFocus={() => {
                setFilteredInstructors(instructors);
                setInstrOpen(true);
              }}
              onBlur={() => setTimeout(() => setInstrOpen(false), 150)}
              onChange={(e) => {
                const value = e.target.value;
                setInstructorSearch(value);
                setInstructorId(""); // nothing selected while typing
                setInstrOpen(true);
                setFilteredInstructors(
                  instructors.filter((i) =>
                    `${i.firstName} ${i.lastName}`
                      .toLowerCase()
                      .includes(value.toLowerCase())
                  )
                );
              }}
            />

            {instrOpen &&
              instructorSearch &&
              !instructorId &&
              filteredInstructors.length === 0 && (
                <ul className="suggestion-list">
                  <li className="empty">No results found</li>
                </ul>
              )}

            {instrOpen && filteredInstructors.length > 0 && (
              <ul className="suggestion-list">
                {filteredInstructors.map((i) => (
                  <li
                    key={i._id}
                    onMouseDown={() => {
                      setInstructorId(i._id);
                      setInstructorSearch(`${i.firstName} ${i.lastName}`);
                      setFilteredInstructors([]);
                      setInstrOpen(false);
                    }}
                  >
                    {i.firstName} {i.lastName}
                  </li>
                ))}
              </ul>
            )}
          </div>

          {errors.instructorId && (
            <div className="error">{errors.instructorId}</div>
          )}
        </div>

        <div className="actions">
          <button className="btn btn-outline" onClick={onClose}>
            Cancel
          </button>
          <button
            className="btn btn-primary"
            disabled={loading}
            onClick={handleSave}
          >
            {loading ? "Saving..." : "Save"}
          </button>
        </div>
      </div>
    </div>
  );
}
