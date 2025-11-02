/**
 * @file studentToolBar.test.js
 *
 * End-to-end style unit tests for the StudentToolBar component.
 * Focus: search functionality, filter tags, action buttons, and user interactions.
 *
 * Key patterns:
 * - Mock callback functions for user actions.
 * - Test search input, filter tags, button clicks, and responsive behavior.
 * - Use Testing Library queries that reflect user behavior.
 */

import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import StudentToolBar from "../components/studentToolBar";

// Helper: render the component with common defaults
const renderStudentToolBar = (opts = {}) => {
  const {
    searchTerm = "",
    onSearchChange = jest.fn(),
    selectedFilter = null,
    onFilterChange = jest.fn(),
    totalStudents = 25,
    onAddStudent = jest.fn(),
    onAllocateStudent = jest.fn(),
  } = opts;
// Render component
  const utils = render(
    <StudentToolBar
      searchTerm={searchTerm}
      onSearchChange={onSearchChange}
      selectedFilter={selectedFilter}
      onFilterChange={onFilterChange}
      totalStudents={totalStudents}
      onAddStudent={onAddStudent}
      onAllocateStudent={onAllocateStudent}
    />
  );
// Return utilities and mocks
  return {
    onSearchChange,
    onFilterChange,
    onAddStudent,
    onAllocateStudent,
    ...utils,
  };
};

// Main test suite for StudentToolBar component

describe("StudentToolBar component (.js)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

// Test: Renders all main toolbar elements
  test("renders all toolbar elements", () => {
    renderStudentToolBar();

    // Dashboard header
    expect(screen.getByText("Student Dashboard")).toBeInTheDocument();

    // Filter tags
    expect(screen.getByText("RPL")).toBeInTheDocument();
    expect(screen.getByText("PPL")).toBeInTheDocument();
    expect(screen.getByText("CPL")).toBeInTheDocument();

    // Search input
    expect(screen.getByPlaceholderText("Student Search")).toBeInTheDocument();

    // Action sections
    expect(screen.getByText("Total Enrolled Students")).toBeInTheDocument();
    expect(screen.getByText("Student Groups")).toBeInTheDocument();
    expect(screen.getByText("Add New Students")).toBeInTheDocument();
    expect(screen.getByText("Allocate Student")).toBeInTheDocument();
    expect(screen.getByText("New Enrollments")).toBeInTheDocument();
  });

// Test: Search input displays current search term
  test("displays current search term in input", () => {
    renderStudentToolBar({ searchTerm: "John Doe" });

    const searchInput = screen.getByPlaceholderText("Student Search");
    expect(searchInput).toHaveValue("John Doe");
  });

// Test: onSearchChange called on input change
  test("calls onSearchChange when search input changes", async () => {
    const { onSearchChange } = renderStudentToolBar();

    const searchInput = screen.getByPlaceholderText("Student Search");
    await userEvent.type(searchInput, "Jane");

    // onSearchChange is called for each character typed individually
    expect(onSearchChange).toHaveBeenCalledTimes(4); // J, a, n, e
    expect(onSearchChange).toHaveBeenNthCalledWith(1, "J");
    expect(onSearchChange).toHaveBeenNthCalledWith(2, "a");
    expect(onSearchChange).toHaveBeenNthCalledWith(3, "n");
    expect(onSearchChange).toHaveBeenNthCalledWith(4, "e");
  });

// Test: Filter tags render and handle clicks
  test("renders filter tags and handles clicks", async () => {
    const { onFilterChange } = renderStudentToolBar();

    const rplTag = screen.getByText("RPL");
    const pplTag = screen.getByText("PPL");
    const cplTag = screen.getByText("CPL");

    expect(rplTag).toBeInTheDocument();
    expect(pplTag).toBeInTheDocument();
    expect(cplTag).toBeInTheDocument();

    // Click RPL tag
    await userEvent.click(rplTag);
    expect(onFilterChange).toHaveBeenCalledWith("RPL");

    // Click PPL tag
    await userEvent.click(pplTag);
    expect(onFilterChange).toHaveBeenCalledWith("PPL");

    // Click CPL tag
    await userEvent.click(cplTag);
    expect(onFilterChange).toHaveBeenCalledWith("CPL");
  });

// Test: Active state for selected filter tag
  test("shows active state for selected filter", () => {
    renderStudentToolBar({ selectedFilter: "RPL" });

    const rplTag = screen.getByText("RPL");
    const pplTag = screen.getByText("PPL");

    expect(rplTag).toHaveClass("active");
    expect(pplTag).not.toHaveClass("active");
  });

// Test: Deselect filter when clicking active tag
  test("deselects filter when clicking active tag", async () => {
    const { onFilterChange } = renderStudentToolBar({ selectedFilter: "RPL" });

    const rplTag = screen.getByText("RPL");
    await userEvent.click(rplTag);

    expect(onFilterChange).toHaveBeenCalledWith(null);
  });

// Test: Displays correct total students count
  test("displays total students count", () => {
    renderStudentToolBar({ totalStudents: 42 });

    expect(screen.getByText("42")).toBeInTheDocument();
  });

// Test: Add Student section calls onAddStudent when clicked
  test("calls onAddStudent when Add New Students section is clicked", async () => {
    const { onAddStudent } = renderStudentToolBar();

    // Find the clickable section containing "New Enrollments"
    const addStudentSection = screen
      .getByText("New Enrollments")
      .closest(".toolbar-section");
    expect(addStudentSection).toHaveStyle("cursor: pointer");

    await userEvent.click(addStudentSection);
    expect(onAddStudent).toHaveBeenCalledTimes(1);
  });

 /// Test: Allocate Student section calls onAllocateStudent when clicked
  test("calls onAllocateStudent when Student Groups section is clicked", async () => {
    const { onAllocateStudent } = renderStudentToolBar();

    // Find the clickable section containing "Allocate Student"
    const allocateSection = screen
      .getByText("Allocate Student")
      .closest(".toolbar-section");
    expect(allocateSection).toHaveStyle("cursor: pointer");

    await userEvent.click(allocateSection);
    expect(onAllocateStudent).toHaveBeenCalledTimes(1);
  });
/// Test: Search icon is rendered correctly
  test("displays search icon", () => {
    renderStudentToolBar();

    // Check for SVG element by class name
    const searchIcon = document.querySelector(".search-icon");
    expect(searchIcon).toBeInTheDocument();
    expect(searchIcon.tagName).toBe("svg");

    // Check for SVG path with the specific search icon path
    const svgPath = document.querySelector(
      "path[d*='M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z']"
    );
    expect(svgPath).toBeInTheDocument();
  });

 /// Test: Clears search when input is cleared
  test("clears search when input is cleared", async () => {
    const { onSearchChange } = renderStudentToolBar({ searchTerm: "John Doe" });

    const searchInput = screen.getByPlaceholderText("Student Search");

    // Clear the input
    await userEvent.clear(searchInput);

    expect(onSearchChange).toHaveBeenCalledWith("");
  });

/// Test: Component has correct styling and structure
  test("has correct styling and structure", () => {
    const { container } = renderStudentToolBar();

    // Check main container classes
    const dashboardContainer = container.querySelector(
      ".student-dashboard-container"
    );
    expect(dashboardContainer).toBeInTheDocument();

    const toolbarContainer = container.querySelector(".toolbar-container");
    expect(toolbarContainer).toBeInTheDocument();

    // Check bordered sections
    const borderedSections = container.querySelectorAll(".bordered-section");
    expect(borderedSections.length).toBeGreaterThan(0);

    // Check hoverable sections
    const hoverableSections = container.querySelectorAll(".hoverable-section");
    expect(hoverableSections.length).toBe(2); // Add Student and Allocate Student sections
  });

/// Test: Handles different student counts
  test("handles different student counts", () => {
    // Test with 0 students
    const { rerender } = renderStudentToolBar({ totalStudents: 0 });
    expect(screen.getByText("0")).toBeInTheDocument();

    // Test with 1 student
    rerender(
      <StudentToolBar
        searchTerm=""
        onSearchChange={jest.fn()}
        selectedFilter={null}
        onFilterChange={jest.fn()}
        totalStudents={1}
        onAddStudent={jest.fn()}
        onAllocateStudent={jest.fn()}
      />
    );
    expect(screen.getByText("1")).toBeInTheDocument();

    // Test with large number
    rerender(
      <StudentToolBar
        searchTerm=""
        onSearchChange={jest.fn()}
        selectedFilter={null}
        onFilterChange={jest.fn()}
        totalStudents={999}
        onAddStudent={jest.fn()}
        onAllocateStudent={jest.fn()}
      />
    );
    expect(screen.getByText("999")).toBeInTheDocument();
  });

/// Test: Filter tags have correct container structure
  test("filter tags have correct container structure", () => {
    const { container } = renderStudentToolBar();

    const tagsContainer = container.querySelector(".tags-container");
    expect(tagsContainer).toBeInTheDocument();

    const filterTags = container.querySelectorAll(".filter-tag");
    expect(filterTags).toHaveLength(3); // RPL, PPL, CPL
  });
/// Test: Search wrapper structure
  test("search wrapper has correct structure", () => {
    const { container } = renderStudentToolBar();

    const searchWrapper = container.querySelector(".search-wrapper");
    expect(searchWrapper).toBeInTheDocument();

    const searchInput = searchWrapper.querySelector(".search-input");
    expect(searchInput).toBeInTheDocument();

    const searchIcon = searchWrapper.querySelector(".search-icon");
    expect(searchIcon).toBeInTheDocument();
  });
/// Test: Section labels and values are properly structured
  test("section labels and values are properly structured", () => {
    const { container } = renderStudentToolBar({ totalStudents: 50 });

    // Total Students section
    const totalStudentsLabel = screen.getByText("Total Enrolled Students");
    expect(totalStudentsLabel).toHaveClass("section-label");

    const totalStudentsValue = screen.getByText("50");
    expect(totalStudentsValue).toHaveClass("section-value");

    // Student Groups section
    const studentGroupsLabel = screen.getByText("Student Groups");
    expect(studentGroupsLabel).toHaveClass("section-label");

    const allocateValue = screen.getByText("Allocate Student");
    expect(allocateValue).toHaveClass("section-value");

    // Add Students section
    const addStudentsLabel = screen.getByText("Add New Students");
    expect(addStudentsLabel).toHaveClass("section-label");

    const newEnrollmentsValue = screen.getByText("New Enrollments");
    expect(newEnrollmentsValue).toHaveClass("section-value");
  });

 /// Test: Handles missing props gracefully
  test("handles missing props gracefully", () => {
    // Render with minimal props
    const { container } = render(<StudentToolBar />);

    expect(container.firstChild).toBeInTheDocument();
    expect(screen.getByText("Student Dashboard")).toBeInTheDocument();
    expect(screen.getByPlaceholderText("Student Search")).toHaveValue("");
  });
});
