import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Sidebar from "../components/sidebar";

// Mock the logo import
jest.mock("../assets/AAD_Large_Logo.svg", () => "test-logo.svg");

// Mock react-router-dom
jest.mock("react-router-dom", () => ({
  NavLink: ({ children, to, className, onClick }) => {
    const isActive = to === "/students";
    const computedClass =
      typeof className === "function" ? className({ isActive }) : className;
    const handleClick = (e) => {
      if (onClick) onClick(e);
    };
    return (
      <a href={to} data-testid={`nav-${to}`} className={computedClass} onClick={handleClick}>
        {children}
      </a>
    );
  },
}));

// Ensure React is available globally
if (typeof global.React === "undefined") {
  global.React = React;
}
// Helper to set viewport width
const setViewportWidth = (width) => {
  Object.defineProperty(window, "innerWidth", {
    writable: true,
    configurable: true,
    value: width,
  });
  window.dispatchEvent(new Event("resize"));
};
// Render Sidebar component
const renderSidebar = () => render(<Sidebar />);
// Sidebar tests
describe("Sidebar", () => {
  beforeEach(() => {
    setViewportWidth(1024);
  });

  it("renders navigation links", () => {
    renderSidebar();
    expect(screen.getByText("Dashboard")).toBeInTheDocument();
    expect(screen.getByText("Students")).toBeInTheDocument();
    expect(screen.getByText("Media Library")).toBeInTheDocument();
  });
// Test logo rendering
  it("renders logout link", () => {
    renderSidebar();
    expect(screen.getByText("Logout")).toBeInTheDocument();
  });
// Test active link styling
  it("applies active class to active nav link", () => {
    renderSidebar();
    const dashboardLink = screen.getByTestId("nav-/dashboard");
    const studentsLink = screen.getByTestId("nav-/students");
    expect(dashboardLink.className).toContain("aa-link");
    expect(studentsLink.className).toContain("active");
  });
// Test mobile menu toggle
  it("toggles mobile menu and overlay when viewport is mobile", async () => {
    setViewportWidth(800);
    renderSidebar();

    const menuButton = screen.getByRole("button", { name: /toggle menu/i });
    await userEvent.click(menuButton);

    let overlay = document.querySelector(".aa-overlay");
    expect(overlay).not.toBeNull();

    const closeButton = screen.getByRole("button", { name: /close menu/i });
    await userEvent.click(closeButton);
    overlay = document.querySelector(".aa-overlay");
    expect(overlay).toBeNull();
  });
// Test: closes mobile menu on nav link or overlay click
  it("closes mobile menu when overlay or nav link is clicked", async () => {
    setViewportWidth(700);
    renderSidebar();

    await userEvent.click(screen.getByRole("button", { name: /toggle menu/i }));

    await userEvent.click(screen.getByTestId("nav-/dashboard"));
    let overlay = document.querySelector(".aa-overlay");
    expect(overlay).toBeNull();

    await userEvent.click(screen.getByRole("button", { name: /toggle menu/i }));
    const aside = screen.getByRole("complementary");
    expect(aside.className).toContain("aa-sidebar-open");

    overlay = document.querySelector(".aa-overlay");
    fireEvent.click(overlay);
    overlay = document.querySelector(".aa-overlay");
    expect(overlay).toBeNull();
  });
});
