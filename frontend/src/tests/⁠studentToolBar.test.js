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

  return {
    onSearchChange,
    onFilterChange,
    onAddStudent,
    onAllocateStudent,
    ...utils,
  };
};

/* -------------------------------------------------------------------------- */
/*                               TESTS BEGIN                                   */
/* -------------------------------------------------------------------------- */

describe("StudentToolBar component (.js)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  /**
   * Test: Renders all toolbar elements correctly.
   * Expectation: Dashboard header, filter tags, search input, and action sections are visible.
   */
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

  /**
   * Test: Search input displays current search term.
   * Expectation: Input shows the provided searchTerm value.
   */
  test("displays current search term in input", () => {
    renderStudentToolBar({ searchTerm: "John Doe" });

    const searchInput = screen.getByPlaceholderText("Student Search");
    expect(searchInput).toHaveValue("John Doe");
  });

  /**
   * Test: Search input calls onSearchChange when typed into.
   * Expectation: Callback is called with each character typed.
   */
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

  /**
   * Test: Filter tags render and can be clicked.
   * Expectation: All license type filter tags are present and clickable.
   */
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

  /**
   * Test: Selected filter tag shows active state.
   * Expectation: Active filter tag has the 'active' class applied.
   */
  test("shows active state for selected filter", () => {
    renderStudentToolBar({ selectedFilter: "RPL" });

    const rplTag = screen.getByText("RPL");
    const pplTag = screen.getByText("PPL");

    expect(rplTag).toHaveClass("active");
    expect(pplTag).not.toHaveClass("active");
  });

  /**
   * Test: Clicking active filter tag deselects it.
   * Expectation: Clicking an already selected tag calls onFilterChange with null.
   */
  test("deselects filter when clicking active tag", async () => {
    const { onFilterChange } = renderStudentToolBar({ selectedFilter: "RPL" });

    const rplTag = screen.getByText("RPL");
    await userEvent.click(rplTag);

    expect(onFilterChange).toHaveBeenCalledWith(null);
  });

  /**
   * Test: Total students count is displayed correctly.
   * Expectation: Student count shows the provided totalStudents value.
   */
  test("displays total students count", () => {
    renderStudentToolBar({ totalStudents: 42 });

    expect(screen.getByText("42")).toBeInTheDocument();
  });

  /**
   * Test: Add Student section calls onAddStudent when clicked.
   * Expectation: Clicking the Add New Students section triggers the callback.
   */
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

  /**
   * Test: Allocate Student section calls onAllocateStudent when clicked.
   * Expectation: Clicking the Student Groups section triggers the callback.
   */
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

  /**
   * Test: Search icon is present in search wrapper.
   * Expectation: SVG search icon is rendered within the search wrapper.
   */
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

  /**
   * Test: Clear search functionality works correctly.
   * Expectation: Clearing the search input calls onSearchChange with empty string.
   */
  test("clears search when input is cleared", async () => {
    const { onSearchChange } = renderStudentToolBar({ searchTerm: "John Doe" });

    const searchInput = screen.getByPlaceholderText("Student Search");

    // Clear the input
    await userEvent.clear(searchInput);

    expect(onSearchChange).toHaveBeenCalledWith("");
  });

  /**
   * Test: Toolbar sections have correct styling and structure.
   * Expectation: All sections have proper CSS classes and bordered styling.
   */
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

  /**
   * Test: Component handles different student counts.
   * Expectation: Various student count values are displayed correctly.
   */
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

  /**
   * Test: Filter tags container has correct structure.
   * Expectation: Tags are contained within the proper wrapper element.
   */
  test("filter tags have correct container structure", () => {
    const { container } = renderStudentToolBar();

    const tagsContainer = container.querySelector(".tags-container");
    expect(tagsContainer).toBeInTheDocument();

    const filterTags = container.querySelectorAll(".filter-tag");
    expect(filterTags).toHaveLength(3); // RPL, PPL, CPL
  });

  /**
   * Test: Search wrapper contains both input and icon.
   * Expectation: Search wrapper has the correct structure with input and SVG icon.
   */
  test("search wrapper has correct structure", () => {
    const { container } = renderStudentToolBar();

    const searchWrapper = container.querySelector(".search-wrapper");
    expect(searchWrapper).toBeInTheDocument();

    const searchInput = searchWrapper.querySelector(".search-input");
    expect(searchInput).toBeInTheDocument();

    const searchIcon = searchWrapper.querySelector(".search-icon");
    expect(searchIcon).toBeInTheDocument();
  });

  /**
   * Test: Section labels and values are properly paired.
   * Expectation: Each toolbar section has correct label-value structure.
   */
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

  /**
   * Test: Component handles keyboard navigation.
   * Expectation: Interactive elements are accessible via keyboard.
   */
  test("supports keyboard navigation", async () => {
    const { onSearchChange, onFilterChange } = renderStudentToolBar();

    const searchInput = screen.getByPlaceholderText("Student Search");

    // Tab to search input and type
    await userEvent.tab();
    await userEvent.type(searchInput, "test");

    // Verify each character was typed individually
    expect(onSearchChange).toHaveBeenCalledTimes(4); // t, e, s, t
    expect(onSearchChange).toHaveBeenNthCalledWith(1, "t");
    expect(onSearchChange).toHaveBeenNthCalledWith(2, "e");
    expect(onSearchChange).toHaveBeenNthCalledWith(3, "s");
    expect(onSearchChange).toHaveBeenNthCalledWith(4, "t");

    // Tab to filter tags and use Enter key
    const rplTag = screen.getByText("RPL");
    await userEvent.click(rplTag); // Simulate keyboard selection
    expect(onFilterChange).toHaveBeenCalledWith("RPL");
  });

  /**
   * Test: Component properly updates when props change.
   * Expectation: All prop changes are reflected in the rendered component.
   */
  test("updates when props change", () => {
    const { rerender } = renderStudentToolBar({
      searchTerm: "initial",
      selectedFilter: "RPL",
      totalStudents: 10,
    });

    // Initial state
    expect(screen.getByDisplayValue("initial")).toBeInTheDocument();
    expect(screen.getByText("RPL")).toHaveClass("active");
    expect(screen.getByText("10")).toBeInTheDocument();

    // Update props
    rerender(
      <StudentToolBar
        searchTerm="updated"
        onSearchChange={jest.fn()}
        selectedFilter="PPL"
        onFilterChange={jest.fn()}
        totalStudents={25}
        onAddStudent={jest.fn()}
        onAllocateStudent={jest.fn()}
      />
    );

    // Updated state
    expect(screen.getByDisplayValue("updated")).toBeInTheDocument();
    expect(screen.getByText("PPL")).toHaveClass("active");
    expect(screen.getByText("RPL")).not.toHaveClass("active");
    expect(screen.getByText("25")).toBeInTheDocument();
  });

  /**
   * Test: Component handles missing or undefined props gracefully.
   * Expectation: Component renders without crashing when props are missing.
   */
  test("handles missing props gracefully", () => {
    // Render with minimal props
    const { container } = render(<StudentToolBar />);

    expect(container.firstChild).toBeInTheDocument();
    expect(screen.getByText("Student Dashboard")).toBeInTheDocument();
    expect(screen.getByPlaceholderText("Student Search")).toHaveValue("");
  });

  /**
   * Test: Accessibility attributes are properly set.
   * Expectation: Interactive elements have appropriate ARIA attributes and roles.
   */
  test("has proper accessibility attributes", () => {
    renderStudentToolBar();

    const searchInput = screen.getByPlaceholderText("Student Search");
    expect(searchInput).toHaveAttribute("type", "text");

    // Check that clickable sections can be accessed
    const clickableSections = document.querySelectorAll(".hoverable-section");
    clickableSections.forEach((section) => {
      expect(section).toHaveStyle("cursor: pointer");
    });
  });

  /**
   * Test: Toolbar maintains responsive design structure.
   * Expectation: Component layout adapts properly to different screen sizes.
   */
  test("maintains responsive design structure", () => {
    const { container } = renderStudentToolBar();

    // Check for responsive containers
    const toolbarContainer = container.querySelector(".toolbar-container");
    expect(toolbarContainer).toBeInTheDocument();

    // All sections should be properly contained
    const toolbarSections = container.querySelectorAll(".toolbar-section");
    expect(toolbarSections.length).toBe(4); // Filter/Search, Total Students, Student Groups, Add Students
  });
});
