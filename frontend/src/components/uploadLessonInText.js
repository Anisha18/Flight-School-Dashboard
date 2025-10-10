import React from "react";
import "../css/uploadLessonInText.css";

export default function UploadLessonInText({
  onUploadImage,
  onAddContext,
  disabled = false,
  showTextInput = false,
  textValue = "",
  onTextChange,
  onTextSave,
  onTextCancel,
  savedItems = [],
  onDeleteSavedItem,
  onReorderSavedItems,
}) {
  const handleDragStart = (e, index) => {
    e.dataTransfer.setData("text/plain", index.toString());
    e.dataTransfer.effectAllowed = "move";
    const row = e.target.closest(".saved-content-row");
    if (row) row.classList.add("dragging");
  };

  const handleDragEnd = (e) => {
    const row = e.target.closest(".saved-content-row");
    if (row) row.classList.remove("dragging");
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
  };

  const handleDrop = (e, dropIndex) => {
    e.preventDefault();
    const dragIndex = parseInt(e.dataTransfer.getData("text/plain"));
    if (dragIndex !== dropIndex && onReorderSavedItems) {
      onReorderSavedItems(dragIndex, dropIndex);
    }
  };

  // Temporary wrapper for file input to generate preview
  const handleFileInput = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const previewUrl = URL.createObjectURL(file);

    // Pass file and preview to parent
    onUploadImage && onUploadImage({ file, previewUrl });
    
    // Clear input value to allow same file re-upload if needed
    e.target.value = "";
  };

  return (
    <div className="upload-lesson-container">
      <div className="upload-lesson-content-wrapper">
        {/* Saved content display (texts and images in chronological order) */}
        {savedItems.map((item, index) => (
          <div
            key={`${item.type}-${index}`}
            className="saved-content-row"
            onDragOver={handleDragOver}
            onDrop={(e) => handleDrop(e, index)}
          >
            <div
              className="saved-content-delete-btn"
              onClick={() => onDeleteSavedItem && onDeleteSavedItem(index)}
            >
              <span className="material-symbols-outlined">remove</span>
            </div>
            <div
              className="drag-handle"
              draggable
              onDragStart={(e) => handleDragStart(e, index)}
              onDragEnd={handleDragEnd}
            >
              <span className="material-symbols-outlined">drag_indicator</span>
            </div>
            {item.type === "text" ? (
              <div className="saved-text-area">
                <div className="saved-text-content">{item.content}</div>
              </div>
            ) : (
              <div className="saved-image-area">
                {item.imageUrl ? (
                  <div className="saved-image-preview">
                    <img
                      src={item.imageUrl}
                      alt={item.content}
                      className="saved-image-display"
                    />
                  </div>
                ) : (
                  <div className="saved-image-content">
                    <span className="material-symbols-outlined">image</span>
                    <span className="saved-image-label">{item.content}</span>
                  </div>
                )}
              </div>
            )}
          </div>
        ))}

        {showTextInput ? (
          // Text input mode
          <div className="upload-lesson-area text-input-mode">
            <div className="text-input-container">
              <textarea
                className="lesson-text-input"
                value={textValue}
                onChange={(e) => onTextChange && onTextChange(e.target.value)}
                placeholder="Add your context here..."
                autoFocus
              />
              <div className="text-input-buttons">
                <button
                  className="text-save-btn"
                  onClick={onTextSave}
                  disabled={!textValue.trim()}
                >
                  Save
                </button>
                <button className="text-cancel-btn" onClick={onTextCancel}>
                  Cancel
                </button>
              </div>
            </div>
          </div>
        ) : (
          // Button options mode
          <div className="upload-lesson-row">
            <div className="upload-lesson-icon">
              <span className="material-symbols-outlined">add</span>
            </div>
            <div className="upload-lesson-area">
              <div className="upload-lesson-content">
                <div className="upload-options">
                  {/* Upload Image */}
                  <label
                    className={`upload-option-btn ${disabled ? "disabled" : ""}`}
                    style={{ cursor: disabled ? "not-allowed" : "pointer" }}
                  >
                    <span className="material-symbols-outlined">image</span>
                    Upload Image
                    <input
                      type="file"
                      accept="image/*"
                      style={{ display: "none" }}
                      onChange={handleFileInput}
                      disabled={disabled}
                    />
                  </label>

                  <div className="option-divider">/</div>

                  {/* Add Context */}
                  <button
                    className={`upload-option-btn ${disabled ? "disabled" : ""}`}
                    onClick={!disabled ? onAddContext : undefined}
                    disabled={disabled}
                  >
                    <span className="material-symbols-outlined">edit</span>
                    Add Context
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
