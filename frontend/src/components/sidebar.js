import { useState, useEffect } from "react";
import "../css/sidebar.css";
import logo from "../assets/AAD_Large_Logo.svg";
import { NavLink } from "react-router-dom";

// simple inline icons (inherit currentColor)
const IconDashboard = () => (
  <span className="material-symbols-outlined">dashboard</span>
);
// Define other icons similarly
const IconStudents = () => (
  <span className="material-symbols-outlined">chat</span>
);
const IconMedia = () => (
  <span className="material-symbols-outlined">article</span>
);

const IconLogout = () => (
  <span className="material-symbols-outlined">logout</span>
);

const IconMenu = () => <span className="material-symbols-outlined">menu</span>;

const IconClose = () => (
  <span className="material-symbols-outlined">close</span>
);

// Define the sidebar menu items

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
// Sidebar component
export default function Sidebar() {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
// Handle window resize to determine mobile view
  useEffect(() => {
    const checkIsMobile = () => {
      setIsMobile(window.innerWidth <= 900);
    };

    checkIsMobile();
    window.addEventListener("resize", checkIsMobile);

    return () => window.removeEventListener("resize", checkIsMobile);
  }, []);
// Toggle mobile menu visibility
  const toggleMobileMenu = () => {
    setIsMobileMenuOpen(!isMobileMenuOpen);
  };
// Close mobile menu
  const closeMobileMenu = () => {
    setIsMobileMenuOpen(false);
  };

  return (
    <>
      {isMobile && (
        <div className="aa-mobile-header">
          <button
            className="aa-menu-toggle"
            onClick={toggleMobileMenu}
            aria-label="Toggle menu"
          >
            <IconMenu />
          </button>
          <img src={logo} alt="Aviation Academy" className="aa-mobile-logo" />
        </div>
      )}

      <aside
        className={`aa-sidebar ${
          isMobile
            ? isMobileMenuOpen
              ? "aa-sidebar-open"
              : "aa-sidebar-closed"
            : ""
        }`}
      >
        {isMobile && (
          <div className="aa-mobile-close">
            <button
              className="aa-close-toggle"
              onClick={closeMobileMenu}
              aria-label="Close menu"
            >
              <IconClose />
            </button>
          </div>
        )}

        <div className="aa-brand">
          <img src={logo} alt="Aviation Academy" className="aa-logo" />
        </div>

        <nav className="aa-nav">
          {MENU.map((item) => (
            <NavLink
              key={item.key}
              to={item.to}
              className={({ isActive }) =>
                `aa-link ${isActive ? "active" : ""}`
              }
              end={item.to === "/dashboard"}
              onClick={isMobile ? closeMobileMenu : undefined}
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

      {isMobile && isMobileMenuOpen && (
        <div className="aa-overlay" onClick={closeMobileMenu}></div>
      )}
    </>
  );
}
