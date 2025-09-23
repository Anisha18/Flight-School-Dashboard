import React from "react";
import { useNavigate } from "react-router-dom";
import "../css/studentDashboard.css";

export default function MediaLibrary() {
  const navigate = useNavigate();

  const handleCourseEditClick = () => {
    navigate("/flightschool-library?component=courseEdit");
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

        <div>
          <p
            onClick={handleCourseEditClick}
            style={{
              cursor: "pointer",
              color: "#1271ff",
              textDecoration: "underline",
              margin: "10px 0",
            }}
          >
            Course Edit page (temporary link)
          </p>
          <p
            onClick={handleCourseCreateClick}
            style={{
              cursor: "pointer",
              color: "#1271ff",
              textDecoration: "underline",
              margin: "10px 0",
            }}
          >
            Course Create page (temporary link)
          </p>
        </div>
      </div>
    </div>
  );
}
