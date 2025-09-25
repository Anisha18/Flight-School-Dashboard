import React from "react";
import MediaLibraryTable from "../components/mediaLibraryTable";
import "../css/mediaLibraryTable.css";

export default function MediaLibrary() {
  return (
    <div className="media-library-page">
      <div className="dashboard-header">
        <h3 className="page-heading">Media Library</h3>
      </div>
      <div className="media-library-header">
        <span className="media-library-subtitle">Library</span>
        <button className="create-btn" type="button">
          Create New Course
        </button>
      </div>
      <MediaLibraryTable />
    </div>
  );
}
