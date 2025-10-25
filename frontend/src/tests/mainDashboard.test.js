import React from "react";
import { render, screen } from "@testing-library/react";
import Dashboard from "../pages/mainDashboard";

describe("Dashboard", () => {
  it("renders welcome message", () => {
    render(<Dashboard />);
    expect(screen.getByText("Welcome back, Flight ABC!")).toBeInTheDocument();
  });

  it("has correct styling classes", () => {
    render(<Dashboard />);
    const container = screen
      .getByText("Welcome back, Flight ABC!")
      .closest(".studentDashboard");
    expect(container).toBeInTheDocument();
  });

  it("renders dashboard header", () => {
    render(<Dashboard />);
    const header = screen
      .getByText("Welcome back, Flight ABC!")
      .closest(".dashboard-header");
    expect(header).toBeInTheDocument();
  });
});
