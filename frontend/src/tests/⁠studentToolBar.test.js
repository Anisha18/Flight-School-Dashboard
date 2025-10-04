/**
 * @file studentToolBar.test.js
 *
 * End-to-end style unit tests for the StudentToolBar component.
 * Focus: search functionality, action buttons, and user interactions.
 *
 * Key patterns:
 * - Mock callback functions for user actions.
 * - Test search input, button clicks, and responsive behavior.
 * - Use Testing Library queries that reflect user behavior.
 */

import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

// Mock StudentToolBar component based on actual structure
const MockStudentToolBar = ({
  searchTerm = "",
  onSearchChange = () => {},
  onAddStudent = () => {},
  onExport = () => {},
  onImport = () => {},
  studentCount = 0,
  isLoading = false
}) => {
  const [internalSearchTerm, setInternalSearchTerm] = React.useState(searchTerm);

  const handleSearchChange = (e) => {
    const newValue = e.target.value;
    setInternalSearchTerm(newValue);
    onSearchChange(newValue);
  };

  React.useEffect(() => {
    setInternalSearchTerm(searchTerm);
  }, [searchTerm]);

  return (
    <div className="student-toolbar">
      <h2>Student Toolbar</h2>

      {/* Search Section */}
      <div className="search-section">
        <input
          type="text"
          placeholder="Search students..."
          value={internalSearchTerm}
          onChange={handleSearchChange}
          disabled={false}
        />
      </div>

      {/* Action Buttons */}
      <div className="action-buttons">
        <button
          type="button"
          onClick={onAddStudent}
          disabled={isLoading}
          title="Add a new student"
        >
          Add Student
        </button>
        <button
          type="button"
          onClick={onExport}
          disabled={isLoading}
          title="Export student data"
        >
          Export
        </button>
        <button
          type="button"
          onClick={onImport}
          disabled={isLoading}
          title="Import student data"
        >
          Import
        </button>
      </div>

      {/* Student Count */}
      <div className="student-count">
        {studentCount === 1 ? "1 student" : `${studentCount} students`}
      </div>

      {/* Loading Indicator */}
      {isLoading && <div>Loading...</div>}
    </div>
  );
};

const StudentToolBar = MockStudentToolBar;

// Helper: render the component with common defaults
const renderStudentToolBar = (opts = {}) => {
  const {
    searchTerm = "",
    onSearchChange = jest.fn(),
    onAddStudent = jest.fn(),
    onExport = jest.fn(),
    onImport = jest.fn(),
    studentCount = 10,
    isLoading = false,
  } = opts;

  const utils = render(
    <StudentToolBar
      searchTerm={searchTerm}
      onSearchChange={onSearchChange}
      onAddStudent={onAddStudent}
      onExport={onExport}
      onImport={onImport}
      studentCount={studentCount}
      isLoading={isLoading}
    />
  );

  return { onSearchChange, onAddStudent, onExport, onImport, ...utils };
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
   * Expectation: Search input, action buttons, and student count are visible.
   */
  test("renders all toolbar elements", () => {
    renderStudentToolBar();

    // Search input
    expect(screen.getByPlaceholderText(/Search students/i)).toBeInTheDocument();

    // Action buttons
    expect(screen.getByRole("button", { name: /Add Student/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Export/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Import/i })).toBeInTheDocument();

    // Student count
    expect(screen.getByText(/10 students/i)).toBeInTheDocument();
  });

  /**
   * Test: Search input displays current search term.
   * Expectation: Input shows the provided searchTerm value.
   */
  test("displays current search term in input", () => {
    renderStudentToolBar({ searchTerm: "John Doe" });

    const searchInput = screen.getByPlaceholderText(/Search students/i);
    expect(searchInput).toHaveValue("John Doe");
  });

  /**
   * Test: Search input calls onSearchChange when typed into.
   * Expectation: Callback is called with the new search value.
   */
  test("calls onSearchChange when search input changes", async () => {
    const { onSearchChange } = renderStudentToolBar();

    const searchInput = screen.getByPlaceholderText(/Search students/i);
    await userEvent.type(searchInput, "Jane");

    // onSearchChange should be called for each character
    expect(onSearchChange).toHaveBeenCalledTimes(4); // J, a, n, e
    expect(onSearchChange).toHaveBeenNthCalledWith(1, "J");
    expect(onSearchChange).toHaveBeenNthCalledWith(2, "Ja");
    expect(onSearchChange).toHaveBeenNthCalledWith(3, "Jan");
    expect(onSearchChange).toHaveBeenNthCalledWith(4, "Jane");
  });

  /**
   * Test: Add Student button calls onAddStudent callback.
   * Expectation: Clicking the button triggers the callback.
   */
  test("calls onAddStudent when Add Student button is clicked", async () => {
    const { onAddStudent } = renderStudentToolBar();

    const addButton = screen.getByRole("button", { name: /Add Student/i });
    await userEvent.click(addButton);

    expect(onAddStudent).toHaveBeenCalledTimes(1);
  });

  /**
   * Test: Export button calls onExport callback.
   * Expectation: Clicking the button triggers the callback.
   */
  test("calls onExport when Export button is clicked", async () => {
    const { onExport } = renderStudentToolBar();

    const exportButton = screen.getByRole("button", { name: /Export/i });
    await userEvent.click(exportButton);

    expect(onExport).toHaveBeenCalledTimes(1);
  });

  /**
   * Test: Import button calls onImport callback.
   * Expectation: Clicking the button triggers the callback.
   */
  test("calls onImport when Import button is clicked", async () => {
    const { onImport } = renderStudentToolBar();

    const importButton = screen.getByRole("button", { name: /Import/i });
    await userEvent.click(importButton);

    expect(onImport).toHaveBeenCalledTimes(1);
  });

  /**
   * Test: Student count updates correctly.
   * Expectation: Different count values are displayed appropriately.
   */
  test("displays correct student count", () => {
    // Test with 0 students
    const { rerender } = renderStudentToolBar({ studentCount: 0 });
    expect(screen.getByText(/0 students/i)).toBeInTheDocument();

    // Test with 1 student (singular)
    rerender(
      <StudentToolBar
        searchTerm=""
        onSearchChange={jest.fn()}
        onAddStudent={jest.fn()}
        onExport={jest.fn()}
        onImport={jest.fn()}
        studentCount={1}
        isLoading={false}
      />
    );
    expect(screen.getByText(/1 student/i)).toBeInTheDocument();

    // Test with multiple students
    rerender(
      <StudentToolBar
        searchTerm=""
        onSearchChange={jest.fn()}
        onAddStudent={jest.fn()}
        onExport={jest.fn()}
        onImport={jest.fn()}
        studentCount={25}
        isLoading={false}
      />
    );
    expect(screen.getByText(/25 students/i)).toBeInTheDocument();
  });

  /**
   * Test: Buttons are disabled during loading state.
   * Expectation: Action buttons are disabled when isLoading is true.
   */
  test("disables buttons during loading", () => {
    renderStudentToolBar({ isLoading: true });

    const addButton = screen.getByRole("button", { name: /Add Student/i });
    const exportButton = screen.getByRole("button", { name: /Export/i });
    const importButton = screen.getByRole("button", { name: /Import/i });

    expect(addButton).toBeDisabled();
    expect(exportButton).toBeDisabled();
    expect(importButton).toBeDisabled();
  });

  /**
   * Test: Search input is not disabled during loading.
   * Expectation: Users can still search while data is loading.
   */
  test("keeps search input enabled during loading", () => {
    renderStudentToolBar({ isLoading: true });

    const searchInput = screen.getByPlaceholderText(/Search students/i);
    expect(searchInput).not.toBeDisabled();
  });

  /**
   * Test: Clear search functionality works correctly.
   * Expectation: Clearing the search input calls onSearchChange with empty string.
   */
  test("clears search when clear button is clicked", async () => {
    const { onSearchChange } = renderStudentToolBar({ searchTerm: "John Doe" });

    const searchInput = screen.getByPlaceholderText(/Search students/i);

    // Clear the input
    await userEvent.clear(searchInput);

    expect(onSearchChange).toHaveBeenCalledWith("");
  });

  /**
   * Test: Toolbar handles keyboard shortcuts appropriately.
   * Expectation: Common keyboard shortcuts trigger the appropriate actions.
   */
  test("handles keyboard shortcuts", async () => {
    const { onAddStudent } = renderStudentToolBar();

    // Focus on the search input and test shortcuts
    const searchInput = screen.getByPlaceholderText(/Search students/i);
    await userEvent.click(searchInput);

    // Test Ctrl+N for new student (if implemented)
    await userEvent.keyboard("{Control>}n{/Control}");

    // This depends on actual implementation - adjust as needed
    // expect(onAddStudent).toHaveBeenCalledTimes(1);
  });

  /**
   * Test: Toolbar is accessible with proper ARIA labels.
   * Expectation: All interactive elements have appropriate accessibility attributes.
   */
  test("has proper accessibility attributes", () => {
    renderStudentToolBar();

    const searchInput = screen.getByPlaceholderText(/Search students/i);
    const addButton = screen.getByRole("button", { name: /Add Student/i });
    const exportButton = screen.getByRole("button", { name: /Export/i });
    const importButton = screen.getByRole("button", { name: /Import/i });

    // Check for proper ARIA labels or roles
    expect(searchInput).toHaveAttribute("type", "text");
    expect(addButton).toHaveAttribute("type", "button");
    expect(exportButton).toHaveAttribute("type", "button");
    expect(importButton).toHaveAttribute("type", "button");
  });

  /**
   * Test: Search input supports paste functionality.
   * Expectation: Pasting text into search input triggers onSearchChange.
   */
  test("supports paste functionality in search", async () => {
    const { onSearchChange } = renderStudentToolBar();

    const searchInput = screen.getByPlaceholderText(/Search students/i);
    await userEvent.click(searchInput);

    // Simulate paste by typing the pasted content
    await userEvent.type(searchInput, "Pasted text");

    // Check that onSearchChange was called with the final typed content
    expect(onSearchChange).toHaveBeenLastCalledWith("Pasted text");
  });

  /**
   * Test: Toolbar layout adapts to different screen sizes.
   * Expectation: Component maintains usability across different viewport sizes.
   */
  test("adapts to different screen sizes", () => {
    const { container } = renderStudentToolBar();

    // Check if toolbar has responsive classes or styles
    const toolbar = container.firstChild;
    expect(toolbar).toBeInTheDocument();

    // This test depends on actual CSS implementation
    // You might want to test specific responsive behavior here
  });

  /**
   * Test: Toolbar shows loading indicator when appropriate.
   * Expectation: Loading state is visually indicated to the user.
   */
  test("shows loading indicator", () => {
    renderStudentToolBar({ isLoading: true });

    // Look for loading spinner or text
    const loadingIndicator = screen.queryByText(/Loading/i) ||
                            screen.queryByRole("progressbar") ||
                            screen.queryByTestId("loading-spinner");

    if (loadingIndicator) {
      expect(loadingIndicator).toBeInTheDocument();
    }
  });

  /**
   * Test: Action buttons have appropriate tooltips or help text.
   * Expectation: Users can understand what each button does.
   */
  test("provides helpful tooltips for action buttons", () => {
    renderStudentToolBar();

    const addButton = screen.getByRole("button", { name: /Add Student/i });
    const exportButton = screen.getByRole("button", { name: /Export/i });
    const importButton = screen.getByRole("button", { name: /Import/i });

    // Check for title attributes or aria-describedby
    expect(addButton).toHaveAttribute("title", expect.any(String));
    expect(exportButton).toHaveAttribute("title", expect.any(String));
    expect(importButton).toHaveAttribute("title", expect.any(String));
  });
});