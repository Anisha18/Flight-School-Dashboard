import "./App.css";
import { Routes, Route, Navigate } from "react-router-dom";
import StudentDashboard from "./pages/studentDashboard";

function App() {
  return (
    <Routes>
      <Route path="/" element={<StudentDashboard />} />
      {/* <Route path="*" element={<Navigate to="/" replace />} /> */}
    </Routes>
  );
}

export default App;
