import React from "react";
import "../css/uploadLessonInPDF.css";

export default function UploadLessonInPDF({
  pdfPages = [],
  onPageTitleChange,
  onPageVisibilityChange,
  onDeletePage,
  onReorderPages,
  onUploadPDF,
}) {
  const handleDragStart = (e, index) => {
    e.dataTransfer.setData("text/plain", index.toString());
    e.dataTransfer.effectAllowed = "move";
    const row = e.target.closest('.pdf-page-row');
    if (row) {
      row.classList.add("dragging");
    }
  };

  const handleDragEnd = (e) => {
    const row = e.target.closest('.pdf-page-row');
    if (row) {
      row.classList.remove("dragging");
    }
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
  };

  const handleDrop = (e, dropIndex) => {
    e.preventDefault();
    const dragIndex = parseInt(e.dataTransfer.getData("text/plain"));

    if (dragIndex !== dropIndex && onReorderPages) {
      onReorderPages(dragIndex, dropIndex);
    }
  };

  const handleTitleEdit = (pageId, newTitle) => {
    if (onPageTitleChange) {
      onPageTitleChange(pageId, newTitle);
    }
  };

  const handleVisibilityToggle = (pageId, isVisible) => {
    if (onPageVisibilityChange) {
      onPageVisibilityChange(pageId, isVisible);
    }
  };

  return (
    <div className="upload-pdf-container">
      <div className="upload-pdf-content-wrapper">
        {/* PDF Pages display */}
        {pdfPages.map((page, index) => (
          <div
            key={page.id}
            className="pdf-page-row"
            onDragOver={handleDragOver}
            onDrop={(e) => handleDrop(e, index)}
          >
            {/* Delete button */}
            <div
              className="pdf-page-delete-btn"
              onClick={() => onDeletePage && onDeletePage(page.id)}
              title="Delete page"
            >
              <span className="material-symbols-outlined">remove</span>
            </div>

            {/* Drag handle */}
            <div
              className="drag-handle"
              draggable
              onDragStart={(e) => handleDragStart(e, index)}
              onDragEnd={handleDragEnd}
              title="Drag to reorder"
            >
              <span className="material-symbols-outlined">drag_indicator</span>
            </div>

            {/* PDF page content area */}
            <div className="pdf-page-area">
              {/* Page controls - title input and visibility checkbox */}
              <div className="pdf-page-controls">
                <div className="page-title-section">
                  <label className="page-title-label">Page {index + 1} Title:</label>
                  <input
                    type="text"
                    className="page-title-input"
                    value={page.title || `Page ${index + 1}`}
                    onChange={(e) => handleTitleEdit(page.id, e.target.value)}
                    placeholder={`Page ${index + 1} title...`}
                  />
                </div>

                <div className="page-visibility-section">
                  <label className="visibility-label">
                    <input
                      type="checkbox"
                      className="visibility-checkbox"
                      checked={page.isVisible !== false} // default to true if not specified
                      onChange={(e) => handleVisibilityToggle(page.id, e.target.checked)}
                    />
                    <span className="checkbox-text">Show this page</span>
                  </label>
                </div>
              </div>

              {/* Page content preview */}
              <div className="pdf-page-content">
                {page.content ? (
                  <div className="page-preview">
                    {/* If page has image/preview */}
                    {page.imageUrl ? (
                      <img
                        src={page.imageUrl}
                        alt={`Page ${index + 1}`}
                        className="page-preview-image"
                      />
                    ) : (
                      /* Text content preview */
                      <div className="page-text-preview">
                        <div className="page-content-text">
                          {page.content.substring(0, 200)}
                          {page.content.length > 200 && "..."}
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  /* Placeholder for empty page */
                  <div className="page-placeholder">
                    <span className="material-symbols-outlined">description</span>
                    <span className="placeholder-text">Page {index + 1}</span>
                  </div>
                )}
              </div>

              {/* Page status indicator */}
              <div className="page-status">
                <span className={`status-indicator ${page.isVisible !== false ? 'visible' : 'hidden'}`}>
                  <span className="material-symbols-outlined">
                    {page.isVisible !== false ? 'visibility' : 'visibility_off'}
                  </span>
                  {page.isVisible !== false ? 'Visible' : 'Hidden'}
                </span>
              </div>
            </div>
          </div>
        ))}

        {/* Upload interface when no PDF pages */}
        {pdfPages.length === 0 && (
          <div className="pdf-upload-row">
            <div className="pdf-upload-icon">
              <span className="material-symbols-outlined">add</span>
            </div>
            <div className="pdf-upload-area">
              <div className="pdf-upload-content">
                <button
                  className="upload-pdf-btn"
                  onClick={onUploadPDF}
                >
                  <span className="material-symbols-outlined">picture_as_pdf</span>
                  Upload PDF
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}