import React, { useState } from "react";
import "../css/notesEditor.css";

const IconEdit = () => <span className="material-symbols-outlined">edit</span>;

const NotesEditor = ({
  initialNotes = "",
  onSave,
  placeholder = "Click edit to add notes...",
}) => {
  const [isEditing, setIsEditing] = useState(false);
  const [content, setContent] = useState(initialNotes);
  const [originalContent, setOriginalContent] = useState(initialNotes);

  const handleEdit = () => {
    setIsEditing(true);
    setOriginalContent(content);

    setTimeout(() => {
      const textarea = document.querySelector(".notes-textarea");
      if (textarea) {
        textarea.focus();
        textarea.setSelectionRange(
          textarea.value.length,
          textarea.value.length
        );
      }
    }, 0);
  };

  const handleSave = async () => {
    try {
      if (onSave) {
        await onSave(content);
      }
      setIsEditing(false);
    } catch (error) {
      console.error("Error saving notes:", error);
    }
  };

  const handleCancel = () => {
    setContent(originalContent);
    setIsEditing(false);
  };

  const handleKeyDown = (e) => {
    if (e.key === "Escape") {
      handleCancel();
    } else if (e.key === "Enter" && e.ctrlKey) {
      handleSave();
    }
  };

  return (
    <div className="notes-editor-container">
      <div className="notes-content">
        <span className="notes-title">Notes:</span>

        {isEditing ? (
          <textarea
            className="notes-textarea"
            value={content}
            onChange={(e) => setContent(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Add notes about this student..."
          />
        ) : (
          <div
            className={`notes-display ${!content ? "empty" : ""}`}
            onClick={handleEdit}
          >
            {content || placeholder}
          </div>
        )}
      </div>

      <div className="notes-buttons">
        {isEditing ? (
          <>
            <button className="save-button" onClick={handleSave}>
              Save
            </button>
            <button className="cancel-button" onClick={handleCancel}>
              Cancel
            </button>
          </>
        ) : (
          <button className="edit-button" onClick={handleEdit}>
            <IconEdit />
          </button>
        )}
      </div>
    </div>
  );
};

export default NotesEditor;

import React, { useState } from "react";
import "../css/notesEditor.css";

const IconEdit = () => <span className="material-symbols-outlined">edit</span>;

const NotesEditor = ({
  initialNotes = "",
  onSave,
  placeholder = "Click edit to add notes...",
}) => {
  const [isEditing, setIsEditing] = useState(false);
  const [content, setContent] = useState(initialNotes);
  const [originalContent, setOriginalContent] = useState(initialNotes);

  const handleEdit = () => {
    setIsEditing(true);
    setOriginalContent(content);

    setTimeout(() => {
      const textarea = document.querySelector(".notes-textarea");
      if (textarea) {
        textarea.focus();
        textarea.setSelectionRange(
          textarea.value.length,
          textarea.value.length
        );
      }
    }, 0);
  };

  const handleSave = async () => {
    try {
      if (onSave) {
        await onSave(content);
      }
      setIsEditing(false);
    } catch (error) {
      console.error("Error saving notes:", error);
    }
  };

  const handleCancel = () => {
    setContent(originalContent);
    setIsEditing(false);
  };

  const handleKeyDown = (e) => {
    if (e.key === "Escape") {
      handleCancel();
    } else if (e.key === "Enter" && e.ctrlKey) {
      handleSave();
    }
  };

  return (
    <div className="notes-editor-container">
      <div className="notes-content">
        <span className="notes-title">Notes:</span>

        {isEditing ? (
          <textarea
            className="notes-textarea"
            value={content}
            onChange={(e) => setContent(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Add notes about this student..."
          />
        ) : (
          <div
            className={`notes-display ${!content ? "empty" : ""}`}
            onClick={handleEdit}
          >
            {content || placeholder}
          </div>
        )}
      </div>

      <div className="notes-buttons">
        {isEditing ? (
          <>
            <button className="save-button" onClick={handleSave}>
              Save
            </button>
            <button className="cancel-button" onClick={handleCancel}>
              Cancel
            </button>
          </>
        ) : (
          <button className="edit-button" onClick={handleEdit}>
            <IconEdit />
          </button>
        )}
      </div>
    </div>
  );
};

export default NotesEditor;