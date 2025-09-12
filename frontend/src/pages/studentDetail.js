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

  return (
    <div className="student-detail-container">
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
              <span className="section-label">
                Aviation Academy Enrolled:{" "}
                {student.enrolledDate
                  ? new Date(student.enrolledDate).toLocaleDateString("en-GB")
                  : "-"}
              </span>
              <span className="section-label">Theory Enrollment:</span>
            </div>
          </div>

          {/* Access Groups */}
          <div className="bar-section bordered-section">
            <div className="section-content">
              <span className="section-label" style={{ fontWeight: "Bold" }}>
                Access Groups
              </span>
              <div className="section-value">
                {student.theoryProgress?.map((p, index) => (
                  <p key={index}>{p.course}</p>
                ))}
              </div>
            </div>
          </div>

          <div className="bar-section bordered-section">
            <div className="section-content">
              <span className="section-label" style={{ fontWeight: "Bold" }}>
                Student Status
              </span>
              <span className="section-label" style={{ fontWeight: "Bold" }}>
                {student.status}
              </span>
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
              <span className="section-label" style={{ fontWeight: "Bold" }}>
                Alerts
              </span>
              <span className="section-value">
                {suggestedStudyAreas.length > 0
                  ? suggestedStudyAreas.join(", ")
                  : "No weak areas"}
              </span>
            </div>
          </div>

          {/* Notes */}
          <div className="bar-section bordered-section" style={{ flex: 2 }}>
            <div className="section-content">
              <span className="section-label" style={{ fontWeight: "Bold" }}>
                Notes
              </span>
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
                className="section-value "
                style={{ fontSize: "20px", padding: "12px 20px" }}
              >
                Learning Progress
              </span>

              <div
                style={{ display: "flex", gap: "8px", marginBottom: "12px" }}
              >
                {student.theoryProgress?.map((enr) => (
                  <button
                    key={enr.enrollmentId}
                    onClick={() => setActiveCourse(enr.course)}
                    style={{
                      padding: "6px 12px",
                      borderRadius: "6px",
                      border: "1px solid #1271ff",
                      backgroundColor:
                        activeCourse === enr.course ? "#1271ff" : "#f3f4f6",
                      color: activeCourse === enr.course ? "#fff" : "#000",
                      fontWeight:
                        activeCourse === enr.course ? "bold" : "normal",
                    }}
                  >
                    {enr.course}
                  </button>
                ))}
              </div>

              {currentCourse?.modules?.map((m) => (
                <div
                  key={m.subject}
                  className="progress-container"
                  style={{
                    display: "flex",
                    alignItems: "center",
                    marginBottom: "6px",
                  }}
                >
                  <div
                    className="progress-bar"
                    style={{ flex: 1, marginRight: "8px" }}
                  >
                    <div
                      className="progress-fill"
                      style={{
                        width: `${m.percentage}%`,
                        backgroundColor:
                          m.percentage > 0 ? "#1271ff" : "#d1d5db",
                        height: "10px",
                        borderRadius: "4px",
                      }}
                    />
                  </div>
                  <span style={{ minWidth: "40px" }}>{m.percentage}%</span>
                  <span style={{ marginLeft: "6px" }}>{m.subject}</span>
                </div>
              ))}

              {/* === OVERALL PROGRESS === */}
              {currentCourse && (
                <div
                  className="progress-container"
                  style={{
                    display: "flex",
                    alignItems: "center",
                    marginTop: "10px",
                  }}
                >
                  <div
                    className="progress-bar"
                    style={{ flex: 1, marginRight: "8px" }}
                  >
                    <div
                      className="progress-fill"
                      style={{
                        width: currentCourse.overall,
                        backgroundColor: "#1271ff",
                        height: "12px",
                        borderRadius: "4px",
                      }}
                    />
                  </div>
                  <span style={{ marginLeft: "6px" }}>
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
        <div
          className="bar-section bordered-section"
          style={{
            display: "flex",
            gap: "16px",
            height: "auto",
            padding: "20px",
            alignItems: "stretch",
          }}
        >
          <div
            style={{
              flex: 1,
              backgroundColor: "#1271ff",
              color: "#fff",
              borderRadius: "12px",
              display: "flex",
              flexDirection: "column",
              justifyContent: "center",
              alignItems: "flex-start",
              padding: "20px",
              minHeight: "250px",
            }}
          >
            <span
              style={{
                fontSize: "16px",
                textAlign: "center",
                fontWeight: "bold",
              }}
            >
              Most Recent Exam Result
            </span>
            <span
              style={{
                fontSize: "40px",
                marginTop: "10px",
              }}
            >
              {examDataForCourse.mostRecentExamResult !== null
                ? `${examDataForCourse.mostRecentExamResult}%`
                : "-"}
            </span>
          </div>

          {/* Exam History Trend */}
          <div
            style={{
              flex: 2,
              background: "#fff",
              padding: "16px",
              borderRadius: "12px",
              display: "flex",
              flexDirection: "column",
              minHeight: "250px",
            }}
          >
            <span
              style={{
                textAlign: "center",
                margin: "0 0 16px 0",
                fontSize: "16px",
              }}
            >
              Exam History Trend
            </span>
            <div style={{ flex: 1, minHeight: "200px" }}>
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
          <div
            style={{
              flex: 2,
              background: "#fff",
              padding: "16px",
              borderRadius: "12px",
              display: "flex",
              flexDirection: "column",
              minHeight: "250px",
            }}
          >
            <span
              style={{
                textAlign: "center",
                margin: "0 0 16px 0",
                fontSize: "16px",
              }}
            >
              Subject Breakdown (Correctly Answer Questions)
            </span>
            <div style={{ flex: 1, minHeight: "200px" }}>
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
