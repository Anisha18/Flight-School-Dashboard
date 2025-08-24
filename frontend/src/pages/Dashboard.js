import React, { useState } from "react";
import AddStudent from "../components/AddStudent";

export default function Dashboard() {
  const [open, setOpen] = useState(false);
  const [successOpen, setSuccessOpen] = useState(false);

  return (
    <div style={{ padding: 20 }}>
      <h1>Dashboard</h1>
      <button className="btn btn-secondary" onClick={() => setOpen(true)}>
        Add New Student
      </button>

      {/* AddStudent Modal */}
      <AddStudent
        visible={open}
        onClose={() => setOpen(false)}
        onSaved={() => {
          setOpen(false);        // close AddStudent modal
          setSuccessOpen(true);  // open success modal
        }}
      />

      {/* Success Modal */}
      {successOpen && (
        <div className="modal-backdrop">
          <div className="modal">
            <h2>Success!</h2>
            <p>Student successfully added.</p>
            <div className="actions">
              <button className="btn btn-primary" onClick={() => setSuccessOpen(false)}>Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
