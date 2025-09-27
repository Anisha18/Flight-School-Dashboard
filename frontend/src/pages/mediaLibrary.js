// src/pages/mediaLibrary.js
import React from "react";
import { useNavigate } from "react-router-dom";
import MediaLibraryTable from "../components/mediaLibraryTable";
import "../css/mediaLibraryTable.css";

export default function MediaLibrary() {
  const navigate = useNavigate();

  return (
    <div className="media-library-page">
      <div className="dashboard-header">
        <h3 className="page-heading">Media Library</h3>
      </div>

      <div className="media-library-header">
        <span className="media-library-subtitle">Library</span>
        <button
          className="create-btn"
          type="button"
          onClick={() => navigate("/media/new")} 
          title="Create New Course"
        >
          Create New Course
        </button>
      </div>

      <MediaLibraryTable />
    </div>
  );
}
