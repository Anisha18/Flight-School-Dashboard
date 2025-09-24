import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import "../css/studentDashboard.css";

const API_BASE = process.env.REACT_APP_API_BASE;

export default function MediaLibrary() {
  const navigate = useNavigate();
  const [courses, setCourses] = useState([]);

  // 🔵 Fetch all courses on mount
  useEffect(() => {
    axios
      .get(`${API_BASE}/api/course`)
      .then((res) => setCourses(res.data))
      .catch((err) => console.error("Error fetching courses:", err));
  }, []);

  const handleCourseClick = (courseId) => {
    navigate(`/flightschool-library?component=courseEdit&id=${courseId}`);
  };

  const handleCourseCreateClick = () => {
    navigate("/flightschool-library?component=courseCreate");
  };

  return (
    <div className="studentDashboard">
      <div className="student-dashboard-container">
        <div className="dashboard-header">
          <h3
            className="text-xl font-semibold"
            style={{
              fontFamily: "Montserrat, sans-serif",
              fontWeight: 700,
              fontSize: "24px",
              lineHeight: "26px",
              marginTop: "44px",
            }}
          >
            Media Library
          </h3>
        </div>

        {/* List all courses */}
        <div style={{ marginTop: "20px" }}>
          <h4 style={{ fontWeight: 600, marginBottom: "10px" }}>Available Courses</h4>
          {courses.length > 0 ? (
            <ul>
              {courses.map((course) => (
                <li
                  key={course._id}
                  onClick={() => handleCourseClick(course._id)}
                  style={{
                    cursor: "pointer",
                    color: "#1271ff",
                    textDecoration: "underline",
                    margin: "8px 0",
                  }}
                >
                  {course.title}
                </li>
              ))}
            </ul>
          ) : (
            <p>No courses available</p>
          )}
        </div>

        {/* Create new course */}
        <div style={{ marginTop: "20px" }}>
          <p
            onClick={handleCourseCreateClick}
            style={{
              cursor: "pointer",
              color: "#1271ff",
              textDecoration: "underline",
            }}
          >
            + Create New Course
          </p>
        </div>
      </div>
    </div>
  );
}
