import React, { useEffect, useMemo, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import "../css/studentDetail.css";
import axios from "axios";

const IconBack = () => (
  <span className="material-symbols-outlined">arrow_back_ios_new</span>
);

export default function StudentDetail() {
  const navigate = useNavigate();

  const handleBackClick = () => {
    navigate("/students");
  };

  return (
    <div className="student-detail-container">
      <div className="detail-header">
        <button
          className="back-button"
          style={{
            marginTop: "44px",
            marginBottom: "12px",
          }}
          onClick={handleBackClick}
        >
          <IconBack />
        </button>
        {/* </h3> */}
      </div>

      <div
        className="bar-container"
        style={{ display: "flex", gap: "16px", alignItems: "stretch" }}
      >
        <div
          className="column"
          style={{
            flex: 1,
            display: "flex",
            flexDirection: "column",
            gap: "12px",
          }}
        >
          <div
            className="bar-section bordered-section"
            style={{
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              minHeight: 0,
              // flex: 1,
            }}
          >
            <div className="section-content">
              <span className="section-label">Name :</span>
              <span className="section-label">License Type :</span>
              <span className="section-label">Aviation Academy Enrolled :</span>
              <span className="section-label">Theory Enrollment :</span>
            </div>
          </div>

          <div
            className="bar-section bordered-section"
            style={{
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              minHeight: 0,
              // flex: 1,
            }}
          >
            <div className="section-content">
              <span className="section-label" style={{ fontWeight: "Bold" }}>
                Access Groups
              </span>
              <span className="section-value">RPL Groups</span>
              <span className="section-value">RPL Groups</span>
            </div>
          </div>

          <div
            className="bar-section bordered-section"
            style={{
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              minHeight: 0,
              // flex: 1,
            }}
          >
            <div className="section-content">
              <span className="section-label" style={{ fontWeight: "Bold" }}>
                Student Status
              </span>
              {/* <span className="section-value">Suggested Study Areas:</span>
              <span className="section-value">Suggested Study Areas:</span> */}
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
          <div
            className="bar-section bordered-section"
            style={{
              flex: 1,
              minHeight: 0,
            }}
          >
            <div className="section-content">
              <span className="section-label" style={{ fontWeight: "Bold" }}>
                Alerts
              </span>
              <span className="section-value">Suggested Study Areas:</span>
              {/* <span className="section-value">Suggested Study Areas:</span> */}
            </div>
          </div>

          <div
            className="bar-section bordered-section"
            style={{
              flex: 2,
              minHeight: 0,
            }}
          >
            <div className="section-content">
              <span className="section-label" style={{ fontWeight: "Bold" }}>
                Notes
              </span>
              {/* <span className="section-value">Suggested Study Areas:</span>
              <span className="section-value">Suggested Study Areas:</span> */}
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
          <div
            className="bar-section bordered-section"
            style={{
              flex: 1,
              minHeight: 0,
            }}
          >
            <div className="section-content">
              <span className="section-label">Section</span>
              <span
                className="section-value "
                style={{ fontSize: "20px", padding: "12px 20px" }}
              >
                Learning Progress
              </span>
            </div>
          </div>
        </div>
      </div>
      <div className="bar-container">
        <div className="bar-section bordered-section">
          <h1>Chart Section</h1>
        </div>
      </div>
    </div>
  );
}
