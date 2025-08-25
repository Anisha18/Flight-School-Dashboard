import "./App.css";
import { Routes, Route, Navigate } from "react-router-dom";
import StudentDashboard from "./pages/studentDashboard";
import Sidebar from "./components/Sidebar";

function App() {
  return (
    <div className="app-container">
      <Sidebar />
      <main className="main-content">
        <StudentDashboard />
      </main>
    </div>
  );
}

export default App;



