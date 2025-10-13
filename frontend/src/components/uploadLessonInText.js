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

  // This hidden input is triggered when the user clicks the Upload Image option
  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      const localUrl = URL.createObjectURL(file);
      onUploadImage(file, localUrl); // send file and preview up
      e.target.value = "";
    }
  };

  return (
    <div className="upload-lesson-container">
      <div className="upload-lesson-content-wrapper">
        {/* ---------------- Saved items (preview section) ---------------- */}
        {savedItems.map((item, index) => (
          <div
            key={`${item.type}-${index}`}
            className="saved-content-row"
            draggable
            onDragStart={(e) => handleDragStart(e, index)}
            onDragEnd={handleDragEnd}
            onDragOver={handleDragOver}
            onDrop={(e) => handleDrop(e, index)}
          >
            {/* Delete button */}
            <div
              className="saved-content-delete-btn"
              onClick={() => onDeleteSavedItem && onDeleteSavedItem(index)}
            >
              <span className="material-symbols-outlined">remove</span>
            </div>

            {/* Drag handle */}
            <div className="drag-handle">
              <span className="material-symbols-outlined">drag_indicator</span>
            </div>

            {/* Content preview */}
            {item.type === "text" ? (
              <div className="saved-text-area">
                <div className="saved-text-content">{item.content}</div>
              </div>
            ) : (
              <div className="saved-image-area">
                <div className="saved-image-preview">
                  <img
                    src={item.imageUrl} // ✅ this now points to API_BASE/api/media/image/:fileName
                    alt={item.content || "uploaded image"}
                    className="saved-image-display"
                    style={{
                      maxWidth: "220px",
                      borderRadius: "8px",
                      boxShadow: "0 0 5px rgba(0,0,0,0.2)",
                      objectFit: "contain",
                    }}
                    onError={(e) => {
                      e.target.src =
                        "https://via.placeholder.com/200?text=Image+Unavailable";
                    }}
                  />
                </div>
              </div>
            )}
          </div>
        ))}

        {/* ---------------- Text input (when adding context) ---------------- */}
        {showTextInput ? (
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
          // ---------------- Default upload options (unchanged UI) ----------------
          <div className="upload-lesson-row">
            <div className="upload-lesson-icon">
              <span className="material-symbols-outlined">add</span>
            </div>
            <div className="upload-lesson-area">
              <div className="upload-lesson-content">
                <div className="upload-options">
                  {/* Upload Image */}
                  <button
                    className={`upload-option-btn ${disabled ? "disabled" : ""}`}
                    onClick={
                      !disabled
                        ? () => document.getElementById("hidden-file-input").click()
                        : undefined
                    }
                    disabled={disabled}
                  >
                    <span className="material-symbols-outlined">image</span>
                    Upload Image
                  </button>

                  <input
                    id="hidden-file-input"
                    type="file"
                    accept="image/*"
                    style={{ display: "none" }}
                    onChange={handleFileChange}
                  />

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
