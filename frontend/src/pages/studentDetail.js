import React, { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import "../css/studentDetail.css";
import axios from "axios";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
} from "recharts";
import SuccessMessage from "../components/successMessage";
import NotesEditor from "../components/notesEditor";
import AssignGroupForStudent from "../components/assignGroupForStudent";

const IconBack = () => (
  <span className="material-symbols-outlined">arrow_back_ios_new</span>
);

export default function StudentDetail() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [student, setStudent] = useState(null);
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [activeCourse, setActiveCourse] = useState(null);
  const [showRemoveSuccess, setShowRemoveSuccess] = useState(false);
  const [showNotesSuccess, setShowNotesSuccess] = useState(false);
  const [showAssignGroupModal, setShowAssignGroupModal] = useState(false);
  const [allGroups, setAllGroups] = useState([]);

  const handleBackClick = () => navigate("/students");

  // Reusable function to fetch student data
  const fetchStudentData = async () => {
    try {
      setLoading(true);

      // Fetch student
      const res = await axios.get(`${process.env.REACT_APP_API_BASE}/api/students/${id}`);
      setStudent(res.data);

      // Fetch notes
      const noteRes = await axios.get(`${process.env.REACT_APP_API_BASE}/api/notes/${id}`);
      setNote(noteRes.data?.content || "");

      // Fetch all groups for mapping
      const groupsRes = await axios.get(`${process.env.REACT_APP_API_BASE}/api/groups`);
      setAllGroups(groupsRes.data || []);

      // Set active course
      if (res.data.theoryProgress?.length > 0) {
        setActiveCourse(res.data.theoryProgress[0].course);
      }

    } catch (err) {
      console.error(err);
      setError("Failed to load student details.");
    } finally {
      setLoading(false);
    }
  };

  // Fetch student data on component mount
  useEffect(() => {
    fetchStudentData();
  }, [id]);

  if (loading)
    return <div className="student-detail-container">Loading...</div>;
  if (error)
    return <div className="student-detail-container text-red-500">{error}</div>;
  if (!student)
    return <div className="student-detail-container">No student found.</div>;

  const currentCourse =
    student.theoryProgress?.find((c) => c.course === activeCourse) || null;

  // Exam results
  const examDataForCourse = student.courseExamResults?.[activeCourse] || {
    examHistoryTrend: [],
    mostRecentExamResult: null,
  };

  const examTrendData = examDataForCourse.examHistoryTrend.map((p, i) => ({
    attempt: i + 1,
    score: p,
  }));
  const chartData = [{ attempt: 0, score: 0 }, ...examTrendData];

  const breakdownData =
    student.subjectBreakdowns?.find((b) => b.course === activeCourse)
      ?.breakdown || [];

  const suggestedStudyAreas = breakdownData
    .filter((s) => s.percentage < 70)
    .map((s) => s.subject);

  // Remove student
  const handleRemoveStudent = async () => {
    try {
      await axios.patch(
        `${process.env.REACT_APP_API_BASE}/api/${student.id}/status`,
        { enabled: false }
      );
      setStudent((prev) => ({ ...prev, enabled: false }));
      setShowRemoveSuccess(true);
    } catch (err) {
      console.error("Error removing student:", err);
      setError("Failed to remove student.");
    }
  };

  const handleCloseRemoveSuccess = () => setShowRemoveSuccess(false);
  const handleCloseNotesSuccess = () => setShowNotesSuccess(false);

  // Save / update note
  const handleSaveNote = async (content) => {
    try {
      const res = await axios.post(
        `${process.env.REACT_APP_API_BASE}/api/notes/${student.id}`,
        { content }
      );
      setNote(res.data.content);
      setShowNotesSuccess(true);
    } catch (err) {
      console.error("Error saving note:", err);
      setError("Failed to save note.");
    }
  };
  const handleEditAccessGroups = () => {
    setShowAssignGroupModal(true);
  };
  const handleCloseAssignGroupModal = () => {
    setShowAssignGroupModal(false);
    fetchStudentData(); // Refresh student data to get updated groups
  };

  const handleAssignGroupSaved = () => {
    setShowAssignGroupModal(false);
    fetchStudentData(); // Refresh student data to get updated groups
  };

  // Before the return statement
  const normalizedGroups = Array.isArray(student.groups)
    ? student.groups
    : typeof student.groups === "string"
      ? student.groups.split(",").map((g) => g.trim())
      : [];

  const currentGroups = normalizedGroups
    .filter((g) => g && g !== "-") // <-- remove empty or placeholder
    .map((g) => {
      if (typeof g === "object" && g._id) return { name: g.name, _id: g._id };
      const group = allGroups.find((grp) => grp.name === g);
      return group ? { name: group.name, _id: group._id } : { name: g };
    });

  return (
    <div className="student-detail-container">
      {/* === SUCCESS MESSAGES === */}
      <SuccessMessage
        show={showRemoveSuccess}
        message="Student removed successfully!"
        onClose={handleCloseRemoveSuccess}
      />
      <SuccessMessage
        show={showNotesSuccess}
        message="Note saved successfully!"
        onClose={handleCloseNotesSuccess}
      />
      <AssignGroupForStudent
        visible={showAssignGroupModal}
        onClose={handleCloseAssignGroupModal}
        onSaved={handleAssignGroupSaved}
        studentId={student?.id}
        studentName={`${student?.firstName || ""} ${
          student?.lastName || ""
        }`.trim()}
        currentGroups={currentGroups}
      />

      {/* === BACK BUTTON === */}
      <div className="detail-header">
        <button
          className="back-button"
          style={{ marginTop: "44px", marginBottom: "12px" }}
          onClick={handleBackClick}
        >
          <IconBack />
        </button>
      </div>

      {/* === TOP INFO SECTIONS === */}
      <div className="bar-container" style={{ display: "flex", gap: "16px" }}>
        {/* Left column */}
        <div
          className="column"
          style={{
            flex: 1,
            display: "flex",
            flexDirection: "column",
            gap: "12px",
          }}
        >
          {/* Student info */}
          <div className="bar-section bordered-section">
            <div className="section-content">
              <span className="section-label">
                Name: {student.firstName} {student.lastName}
              </span>
              <span className="section-label">
                License Type: {student.theoryProgress?.[0]?.course || "-"}
              </span>
              <span className="section-label" style={{ fontWeight: "Bold" }}>
                Most Recent Aviation Academy Enrolled:{" "}
                {student.enrolledDate
                  ? new Date(student.enrolledDate).toLocaleDateString("en-GB")
                  : "-"}
              </span>
            </div>
          </div>

          {/* Access Groups */}
          <div
            className="bar-section bordered-section"
            style={{ position: "relative" }}
          >
            <div className="section-content">
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  marginBottom: "8px",
                }}
              >
                <span className="section-label" style={{ fontWeight: "Bold" }}>
                  Access Groups
                </span>
                <button
                  className="edit-button"
                  onClick={handleEditAccessGroups}
                  style={{
                    background: "none",
                    border: "none",
                    color: "black",
                    cursor: "pointer",
                    padding: "4px",
                    paddingLeft: "10px",
                    borderRadius: "4px",
                    display: "flex",
                    alignItems: "center",
                    fontSize: "16px",
                  }}
                  title="Edit Access Groups"
                >
                  <span className="material-symbols-outlined">edit</span>
                </button>
              </div>
              <div className="section-value">{student.groups || "-"}</div>
            </div>
          </div>

          {/* Status */}
          <div
            className="bar-section bordered-section"
            style={{ position: "relative" }}
          >
            <div className="section-content">
              <span className="section-label" style={{ fontWeight: "Bold" }}>
                Student Status
              </span>
              <span className="section-label">
                {student.enabled ? "Active" : "Inactive"}
              </span>
              <span className="section-label" style={{ paddingTop: "8px" }}>
                Theory Enrollment: {/* Handles empty theoryProgress array */}
                {student.theoryProgress?.length > 0
                  ? student.theoryProgress.map((p, index) => (
                      <span key={index}>{p.subjects.join(", ")}</span>
                    ))
                  : "-"}
              </span>
              <div className="section-value"></div>
            </div>
            <button className="remove-button" onClick={handleRemoveStudent}>
              Remove
            </button>
          </div>
        </div>

        {/* Middle column */}
        <div
          className="column"
          style={{
            flex: 1,
            display: "flex",
            flexDirection: "column",
            gap: "12px",
          }}
        >
          <div className="bar-section bordered-section" style={{ flex: 1 }}>
            <div className="section-content">
              <span
                className="section-label"
                style={{ fontSize: "18px", fontWeight: "Bold" }}
              >
                Alerts
              </span>
              <p style={{ fontStyle: "italic", fontWeight: 600 }}>
                Suggested Study Areas:
              </p>
              <span className="section-value">
                {/* Handles empty breakdown data */}
                {suggestedStudyAreas.length > 0
                  ? suggestedStudyAreas.join(", ")
                  : "No weak areas"}
              </span>
            </div>
          </div>

          {/* Notes */}
          <div
            className="bar-section bordered-section"
            style={{ flex: 2, position: "relative" }}
          >
            <div className="section-content">
              <NotesEditor
                initialNotes={note}
                onSave={handleSaveNote}
                placeholder="Click edit to add notes..."
              />
            </div>
          </div>
        </div>

        {/* Right column */}
        <div
          className="column"
          style={{
            flex: 1,
            display: "flex",
            flexDirection: "column",
            gap: "12px",
          }}
        >
          <div className="bar-section bordered-section" style={{ flex: 1 }}>
            <div className="section-content">
              <span
                className="section-label"
                style={{ fontSize: "18px", fontWeight: "Bold" }}
              >
                Learning Progress
              </span>
              {/* Conditional rendering for no progress data */}
              {student.theoryProgress?.length > 0 ? (
                <>
                  <div className="course-buttons-container">
                    {student.theoryProgress.map((enr) => (
                      <button
                        key={enr.enrollmentId}
                        onClick={() => setActiveCourse(enr.course)}
                        className={`course-button ${
                          activeCourse === enr.course ? "active" : "inactive"
                        }`}
                      >
                        {enr.course}
                      </button>
                    ))}
                  </div>
                  {currentCourse?.modules?.map((m) => (
                    <div key={m.subject} className="progress-container">
                      <div className="progress-bar">
                        <div
                          className={`progress-fill ${
                            m.percentage > 0 ? "active" : "inactive"
                          }`}
                          style={{ width: `${m.percentage}%` }}
                        />
                      </div>
                      <span className="progress-percentage">
                        {m.percentage}%
                      </span>
                      <span className="progress-subject">{m.subject}</span>
                    </div>
                  ))}
                  {currentCourse && (
                    <div className="progress-container">
                      <div className="progress-bar">
                        <div
                          className="progress-fill active"
                          style={{ width: currentCourse.overall }}
                        />
                      </div>
                      <span className="progress-percentage">
                        {currentCourse.overall}
                      </span>
                      <span className="progress-overall-label">
                        Overall Theory Completed
                      </span>
                    </div>
                  )}
                </>
              ) : (
                <p>No enrollment data available.</p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* === Charts === */}
      <div
        className="bar-container"
        style={{ display: "flex", gap: "16px", minHeight: "400px" }}
      >
        <div className="bar-section bordered-section charts-section">
          {/* Most Recent Exam Result */}
          <div className="exam-result-card">
            <span className="exam-result-title">Most Recent Exam Result</span>
            <span className="exam-result-score">
              {examDataForCourse.mostRecentExamResult !== null
                ? `${examDataForCourse.mostRecentExamResult}%`
                : "-"}
            </span>
          </div>
          {/* Exam History Trend */}
          <div className="chart-container">
            <span className="chart-title">Exam History Trend</span>
            <div className="chart-wrapper">
              {examTrendData.length > 1 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart
                    data={chartData}
                    margin={{ top: 10, right: 10, left: 10, bottom: 10 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="attempt" fontSize={12} />
                    <YAxis domain={[0, 100]} fontSize={12} />
                    <Tooltip />
                    <Line
                      type="monotone"
                      dataKey="score"
                      stroke="#1271ff"
                      strokeWidth={2}
                    />
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <p>Not enough data to show a trend.</p>
              )}
            </div>
          </div>
          {/* Subject Breakdown */}
          <div className="chart-container">
            <span className="chart-title">
              Subject Breakdown (Correctly Answer Questions)
            </span>
            <div className="chart-wrapper">
              {breakdownData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={breakdownData}
                    margin={{ top: 10, right: 10, left: 10, bottom: 10 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="subject" fontSize={12} />
                    <YAxis domain={[0, 100]} fontSize={12} />
                    <Tooltip />
                    <Bar dataKey="percentage" fill="#1271ff" />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <p>No subject breakdown data available.</p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
