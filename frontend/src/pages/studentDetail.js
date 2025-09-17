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
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [activeCourse, setActiveCourse] = useState(null);
  const [showRemoveSuccess, setShowRemoveSuccess] = useState(false);
  const [showNotesSuccess, setShowNotesSuccess] = useState(false);
  const [showAssignGroupModal, setShowAssignGroupModal] = useState(false);
  const handleBackClick = () => {
    navigate("/students");
  };

  useEffect(() => {
    async function fetchStudent() {
      try {
        setLoading(true);
        const res = await axios.get(
          `${process.env.REACT_APP_API_BASE}/api/students/${id}`
        );
        setStudent(res.data);

        // Default active course = first one
        if (res.data.theoryProgress?.length > 0) {
          setActiveCourse(res.data.theoryProgress[0].course);
        }
      } catch (err) {
        console.error(err);
        setError("Failed to load student details.");
      } finally {
        setLoading(false);
      }
    }
    fetchStudent();
  }, [id]);

  if (loading)
    return <div className="student-detail-container">Loading...</div>;
  if (error)
    return <div className="student-detail-container text-red-500">{error}</div>;
  if (!student)
    return <div className="student-detail-container">No student found.</div>;

  const currentCourse = student.theoryProgress.find(
    (c) => c.course === activeCourse
  );

  // Exam results for active course
  const examDataForCourse = student.courseExamResults?.[activeCourse] || {
    examHistoryTrend: [],
    mostRecentExamResult: null,
  };

  // Line chart data (add attempt 0 with score 0)
  const examTrendData = examDataForCourse.examHistoryTrend.map((p, i) => ({
    attempt: i + 1,
    score: p,
  }));
  const chartData = [{ attempt: 0, score: 0 }, ...examTrendData];

  // Breakdown for active course
  const breakdownData =
    student.subjectBreakdowns?.find((b) => b.course === activeCourse)
      ?.breakdown || [];

  // Suggested study areas (anything <70%)
  const suggestedStudyAreas = breakdownData
    .filter((s) => s.percentage < 70)
    .map((s) => s.subject);

  // Handle remove student
  const handleRemoveStudent = async () => {
    try {
      // await removeStudentAPI(student.id);

      console.log("Remove student:", student);

      setShowRemoveSuccess(true);

      // Optionally route back to students list
      // setTimeout(() => {
      //   navigate("/students");
      // }, 2000);
    } catch (error) {
      console.error("Error removing student:", error);
    }
  };

  const handleCloseRemoveSuccess = () => {
    setShowRemoveSuccess(false);
  };

  const handleCloseNotesSuccess = () => {
    setShowNotesSuccess(false);
  };

  const handleEditAccessGroups = () => {
    setShowAssignGroupModal(true);
  };

  const handleCloseAssignGroupModal = () => {
    setShowAssignGroupModal(false);
  };

  const handleAssignGroupSaved = () => {
    setShowAssignGroupModal(false);
    // TODO: Refresh student data to show updated groups
    // You can implement data refresh logic here
  };

  const handleSaveNotes = async (notes) => {
    try {
      // await save notes API
      // await axios.put(
      //   `${process.env.REACT_APP_API_BASE}/api/students/${id}/notes`,
      //   {
      //     notes: notes,
      //   }
      // );

      setStudent((prev) => ({
        ...prev,
        notes: notes,
      }));

      // display success message
      setShowNotesSuccess(true);
      console.log("Notes saved successfully");
    } catch (error) {
      console.error("Error saving notes:", error);
      throw error;
    }
  };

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
        message="Notes saved successfully!"
        onClose={handleCloseNotesSuccess}
      />

      {/* === ASSIGN GROUP MODAL === */}
      <AssignGroupForStudent
        visible={showAssignGroupModal}
        onClose={handleCloseAssignGroupModal}
        onSaved={handleAssignGroupSaved}
        studentId={student?.id}
        studentName={`${student?.firstName || ''} ${student?.lastName || ''}`.trim()}
        currentGroups={student?.theoryProgress || []}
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
      <div
        className="bar-container"
        style={{ display: "flex", gap: "16px", alignItems: "stretch" }}
      >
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
              {/* <span className="section-label">Theory Enrollment:</span> */}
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
              <div className="section-value">
                {student.theoryProgress?.map((p, index) => (
                  <p key={index}>{p.course}</p>
                ))}
              </div>
            </div>
          </div>

          <div
            className="bar-section bordered-section"
            style={{ position: "relative" }}
          >
            <div className="section-content">
              <span className="section-label" style={{ fontWeight: "Bold" }}>
                Student Status
              </span>
              <span className="section-label">{student.status}</span>
              <span className="section-label" style={{ paddingTop: "8px" }}>
                Theory Enrollment:{" "}
                {student.theoryProgress?.map((p, index) => (
                  <span key={index}>{p.subjects.join(", ")}</span>
                ))}
              </span>
              <div className="section-value"></div>
            </div>

            <button className="remove-button" onClick={handleRemoveStudent}>
              Remove
            </button>
          </div>
        </div>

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
                initialNotes={student?.notes || ""}
                onSave={handleSaveNotes}
                placeholder="Click edit to add notes ..."
              />
            </div>
          </div>
        </div>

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
                className="section-label "
                style={{ fontSize: "18px", fontWeight: "Bold" }}
              >
                Learning Progress
              </span>

              <div className="course-buttons-container">
                {student.theoryProgress?.map((enr) => (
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
                  <span className="progress-percentage">{m.percentage}%</span>
                  <span className="progress-subject">{m.subject}</span>
                </div>
              ))}

              {/* === OVERALL PROGRESS === */}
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
            </div>
          </div>
        </div>
      </div>

      <div
        className="bar-container"
        style={{
          display: "flex",
          gap: "16px",
          alignItems: "flex-start",
          height: "auto",
          minHeight: "400px",
        }}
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
            </div>
          </div>

          {/* Subject Breakdown */}
          <div className="chart-container">
            <span className="chart-title">
              Subject Breakdown (Correctly Answer Questions)
            </span>
            <div className="chart-wrapper">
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
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
