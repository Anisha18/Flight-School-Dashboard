import React, { useState } from "react";
import "../css/Sidebar.css";
import logo from "../assets/AAD_Large_Logo.svg";
import { NavLink } from "react-router-dom";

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

const IconLogout = () => (
  <span className="material-symbols-outlined">logout</span>
);

// ❗ No "Flying Syllabus" here

const MENU = [
  {
    key: "dashboard",
    label: "Dashboard",
    to: "/dashboard",
    icon: <IconDashboard />,
  },
  {
    key: "students",
    label: "Students",
    to: "/students",
    icon: <IconStudents />,
  },
  {
    key: "media",
    label: "Media Library",
    to: "/media",
    icon: <IconMedia />,
  },
];

export default function Sidebar() {
  return (
    <aside className="aa-sidebar">
      <div className="aa-brand">
        <img src={logo} alt="Aviation Academy" className="aa-logo" />
      </div>

      <nav className="aa-nav">
        {MENU.map((item) => (
          <NavLink
            key={item.key}
            to={item.to}
            className={({ isActive }) => `aa-link ${isActive ? "active" : ""}`}
            end={item.to === "/dashboard"}
          >
            <span className="aa-icn">{item.icon}</span>
            <span className="aa-text">{item.label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="aa-bottom">
        <a href="#" className="aa-link aa-logout">
          <span className="aa-icn">
            <IconLogout />
          </span>
          <span className="aa-text">Logout</span>
        </a>
      </div>
    </aside>
  );
}
