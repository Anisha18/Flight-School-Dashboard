import CourseInfoEdit from "../components/courseInfoEdit";
import NewCourseCreate from "../components/newCourseCreate";
import React from "react";
import { useSearchParams } from "react-router-dom";
import "../css/studentDashboard.css";

export default function FlightSchoolLibrary() {
  const [searchParams] = useSearchParams();
  const component = searchParams.get("component");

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
            Flight School Library
          </h3>
        </div>

        {component === "courseEdit" && <CourseInfoEdit />}
        {component === "courseCreate" && <NewCourseCreate />}
        {!component && (
          <div>
            <p style={{ marginTop: "20px", color: "#666" }}>
              Select an option from Media Library to view content.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
