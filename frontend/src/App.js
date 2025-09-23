import "./App.css";
import { Routes, Route, Navigate } from "react-router-dom";
import StudentDashboard from "./pages/studentDashboard";
import StudentDetail from "./pages/studentDetail";
import StudentGroup from "./pages/studentGroup";
import Dashboard from "./pages/dashboard";
import MediaLibrary from "./pages/mediaLibrary";
import FlightSchoolLibrary from "./pages/flightSchoolLibrary";
import CourseInfoEdit from "./components/courseInfoEdit";
import Sidebar from "./components/Sidebar";

function App() {
  return (
    <div className="app-container">
      <Sidebar />
      <main className="main-content">
        <Routes>
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/students" element={<StudentDashboard />} />
          <Route path="/students/:id" element={<StudentDetail />} />
          <Route path="/student-groups" element={<StudentGroup />} />
          <Route path="/media" element={<MediaLibrary />} />
          <Route path="/flightschool-library" element={<FlightSchoolLibrary />} />
          <Route path="/edit-course" element={<CourseInfoEdit />} />
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>{" "}
      </main>
    </div>
  );
}

export default App;
