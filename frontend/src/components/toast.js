import React, { useEffect } from "react";
import "../css/toast.css";
// Toast component for displaying messages
export default function Toast({ message, type = "success", onClose }) {
  useEffect(() => {
    const timer = setTimeout(() => {
      onClose();
    }, 3000); 
    return () => clearTimeout(timer);
  }, [onClose]);

  if (!message) return null;
// Render the toast message with a close button
  return (
    <div className={`toast ${type}`}>
      {message}
      <button className="toast-close" onClick={onClose}>
        ✖
      </button>
    </div>
  );
}
