import React, { useEffect } from "react";
import "../css/toast.css";

export default function Toast({ message, type = "success", onClose }) {
  useEffect(() => {
    const timer = setTimeout(() => {
      onClose();
    }, 3000); // auto-hide after 3s
    return () => clearTimeout(timer);
  }, [onClose]);

  if (!message) return null;

  return (
    <div className={`toast ${type}`}>
      {message}
      <button className="toast-close" onClick={onClose}>
        ✖
      </button>
    </div>
  );
}
