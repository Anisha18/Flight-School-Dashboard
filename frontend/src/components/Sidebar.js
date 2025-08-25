import React, { useState } from "react";
import "../css/Sidebar.css";
import logo from "../assets/AAD_Large_Logo.svg";
import mediaIcon from "../assets/media.png";

// simple inline icons (inherit currentColor)
const IconDashboard = () => (
  <span className="material-symbols-outlined">dashboard</span>
);
const IconStudents = () => (
  <span className="material-symbols-outlined">chat</span>
);
const IconMedia = () => (
  <span className="material-symbols-outlined">article</span>
);
// ❗ No "Flying Syllabus" here
const MENU = [
  { key: "dashboard", label: "Dashboard", href: "#", icon: <IconDashboard /> },
  { key: "students", label: "Students", href: "#", icon: <IconStudents /> },
  { key: "media", label: "Media Library", href: "#", icon: <IconMedia /> },
];

export default function Sidebar() {
  const [active, setActive] = useState("dashboard");

  return (
    <aside className="aa-sidebar">
      <div className="aa-brand">
        <img src={logo} alt="Aviation Academy" className="aa-logo" />
      </div>

      <nav className="aa-nav">
        {MENU.map((item) => (
          <a
            key={item.key}
            href={item.href}
            className={`aa-link ${active === item.key ? "active" : ""}`}
            onClick={() => setActive(item.key)}
          >
            <span className="aa-icn">{item.icon}</span>
            <span className="aa-text">{item.label}</span>
          </a>
        ))}
      </nav>

      <div className="aa-bottom">
        <a href="#" className="aa-link aa-logout">
          <span className="aa-icn">⟳</span>
          <span className="aa-text">Logout</span>
        </a>
      </div>
    </aside>
  );
}
