import React from "react";
import MediaLibraryTable from "../components/mediaLibraryTable";
import "../css/mediaLibraryTable.css";

export default function MediaLibrary() {
  return (
    <div className="media-library-page">
      <h1 className="media-library-title">Media Library</h1>
      <div className="media-library-header">
        <span className="media-library-subtitle">Library</span>
        <button className="create-btn">Create New Course</button>
      </div>
      <MediaLibraryTable />
    </div>
  );
}
