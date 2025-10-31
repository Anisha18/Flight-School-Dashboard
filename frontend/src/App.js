import "./App.css";
import { Routes, Route, Navigate } from "react-router-dom";
import StudentDashboard from "./pages/studentDashboard";
import StudentDetail from "./pages/studentDetail";
import StudentGroup from "./pages/studentGroup";
import MainDashboard from "./pages/mainDashboard";
import MediaLibrary from "./pages/mediaLibrary";
import NewCourseCreate from "./components/newCourseCreate";
import CourseInfoEdit from "./components/courseInfoEdit";
import PreviewCourse from "./pages/previewCourse";
import Sidebar from "./components/sidebar";
// Main application component
function App() {
  return (
    // Application layout with sidebar and main content area
    <div className="app-container">
      <Sidebar />
      <main className="main-content">
        <Routes>
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard" element={<MainDashboard />} />
          <Route path="/students" element={<StudentDashboard />} />
          <Route path="/students/:id" element={<StudentDetail />} />
          <Route path="/student-groups" element={<StudentGroup />} />
          <Route path="/media" element={<MediaLibrary />} />
          <Route path="/media/new" element={<NewCourseCreate />} />
          <Route path="/edit-course" element={<CourseInfoEdit />} />
          <Route path="/previewCourse" element={<PreviewCourse />} />
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>{" "}
      </main>
    </div>
  );
}

export default App;
