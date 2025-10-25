import React from "react";
import { render, screen } from "@testing-library/react";
import Sidebar from "../components/sidebar";

// Mock the logo import
jest.mock("../assets/AAD_Large_Logo.svg", () => "test-logo.svg");

// Mock react-router-dom
jest.mock("react-router-dom", () => ({
  NavLink: ({ children, to }) => <a href={to}>{children}</a>,
}));

// Ensure React is available globally
if (typeof global.React === "undefined") {
  global.React = React;
}

const renderSidebar = () => {
  return render(<Sidebar />);
};

describe("Sidebar", () => {
  beforeEach(() => {
    Object.defineProperty(window, "innerWidth", {
      writable: true,
      configurable: true,
      value: 1024,
    });
  });

  it("renders navigation links", () => {
    renderSidebar();
    expect(screen.getByText("Dashboard")).toBeInTheDocument();
    expect(screen.getByText("Students")).toBeInTheDocument();
    expect(screen.getByText("Media Library")).toBeInTheDocument();
  });

  it("renders logout link", () => {
    renderSidebar();
    expect(screen.getByText("Logout")).toBeInTheDocument();
  });
});
