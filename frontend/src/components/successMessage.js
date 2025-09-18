import React, { useEffect } from "react";
import "../css/successMessage.css";

export default function SuccessMessage({ show, message, onClose }) {
  useEffect(() => {
    if (show) {
      const timer = setTimeout(() => {
        onClose();
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, [show, onClose]);

  if (!show) return null;

  return (
    <div className="success-message">
      <span style={{ flex: 1 }}>{message}</span>
      <button onClick={onClose} className="close-button">
        <span
          className="material-symbols-outlined"
          style={{ fontSize: "18px" }}
        >
          close
        </span>
      </button>
    </div>
  );
}

// import React, { useEffect } from "react";
// import "../css/successMessage.css";

// export default function SuccessMessage({ show, message, onClose }) {
//   useEffect(() => {
//     if (show) {
//       const timer = setTimeout(() => {
//         onClose();
//       }, 3000);
//       return () => clearTimeout(timer);
//     }
//   }, [show, onClose]);

//   if (!show) return null;

//   return (
//     <div className="success-message">
//       <span style={{ flex: 1 }}>{message}</span>
//       <button onClick={onClose} className="close-button">
//         <span
//           className="material-symbols-outlined"
//           style={{ fontSize: "18px" }}
//         >
//           close
//         </span>
//       </button>
//     </div>
//   );
// }
