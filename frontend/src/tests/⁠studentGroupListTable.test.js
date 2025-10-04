/**
 * @file studentGroupListTable.test.js
 *
 * End-to-end style unit tests for the StudentGroupListTable component.
 * Focus: student data display, filtering, actions (remove, add), and loading states.
 *
 * Key patterns:
 * - Mock student data and callback functions.
 * - Test table rendering, action buttons, and user interactions.
 * - Use Testing Library queries that reflect user behavior.
 */

import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import StudentGroupListTable from "../components/studentGroupListTable";

// Helper: render the component with common defaults
const renderStudentGroupListTable = (opts = {}) => {
  const {
    students = [
      { id: "s1", name: "John Doe", groups: "Alpha, Beta" },
      { id: "s2", name: "Jane Smith", groups: "Beta" },
      { id: "s3", name: "Bob Johnson", groups: "" },
    ],
    loading = false,
    error = "",
    showActionColumn = true,
    selectedGroupName = "Alpha",
    selectedGroupId = "g1",
    onAddNewStudents = jest.fn(),
    onStudentRemoved = jest.fn(),
  } = opts;

  const utils = render(
    <StudentGroupListTable
      students={students}
      loading={loading}
      error={error}
      showActionColumn={showActionColumn}
      selectedGroupName={selectedGroupName}
      selectedGroupId={selectedGroupId}
      onAddNewStudents={onAddNewStudents}
      onStudentRemoved={onStudentRemoved}
    />
  );

  return { onAddNewStudents, onStudentRemoved, ...utils };
};

/* -------------------------------------------------------------------------- */
/*                               TESTS BEGIN                                   */
/* -------------------------------------------------------------------------- */

describe("StudentGroupListTable component (.js)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  /**
   * Test: Renders table headers correctly.
   * Expectation: All expected column headers are visible.
   */
  test("renders table headers correctly", () => {
    renderStudentGroupListTable();

    expect(screen.getByText("Name")).toBeInTheDocument();
    expect(screen.getByText("Groups")).toBeInTheDocument();
    expect(screen.getByText("Actions")).toBeInTheDocument();
  });

  /**
   * Test: Displays student data in table rows.
   * Expectation: Student names and groups are rendered correctly.
   */
  test("displays student data correctly", () => {
    renderStudentGroupListTable();

    // Check student names
    expect(screen.getByText("John Doe")).toBeInTheDocument();
    expect(screen.getByText("Jane Smith")).toBeInTheDocument();
    expect(screen.getByText("Bob Johnson")).toBeInTheDocument();

    // Check groups
    expect(screen.getByText("Alpha, Beta")).toBeInTheDocument();
    expect(screen.getByText("Beta")).toBeInTheDocument();
  });

  /**
   * Test: Shows loading state correctly.
   * Expectation: Loading message is displayed when loading is true.
   */
  test("shows loading state", () => {
    renderStudentGroupListTable({ loading: true, students: [] });

    expect(screen.getByText(/Loading students/i)).toBeInTheDocument();
  });

  /**
   * Test: Shows error message when error occurs.
   * Expectation: Error message is displayed when error prop is provided.
   */
  test("shows error message", () => {
    renderStudentGroupListTable({
      error: "Failed to load students",
      students: []
    });

    expect(screen.getByText("Failed to load students")).toBeInTheDocument();
  });

  /**
   * Test: Shows empty state when no students.
   * Expectation: Appropriate message is shown when students array is empty.
   */
  test("shows empty state when no students", () => {
    renderStudentGroupListTable({ students: [] });

    expect(screen.getByText(/No students found/i)).toBeInTheDocument();
  });

  /**
   * Test: Action column is hidden when showActionColumn is false.
   * Expectation: Actions header and remove buttons are not visible.
   */
  test("hides action column when showActionColumn is false", () => {
    renderStudentGroupListTable({ showActionColumn: false });

    expect(screen.queryByText("Actions")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /remove/i })).not.toBeInTheDocument();
  });

  /**
   * Test: Remove button calls onStudentRemoved with correct data.
   * Expectation: Callback is called with student ID and group info.
   */
  test("remove button calls onStudentRemoved callback", async () => {
    const { onStudentRemoved } = renderStudentGroupListTable();

    // Find and click the first remove button
    const removeButtons = screen.getAllByRole("button", { name: /remove/i });
    await userEvent.click(removeButtons[0]);

    // Check callback was called
    expect(onStudentRemoved).toHaveBeenCalledTimes(1);
    expect(onStudentRemoved).toHaveBeenCalledWith("s1", expect.any(Array));
  });

  /**
   * Test: Add new students button appears and works correctly.
   * Expectation: Button is visible when group is selected and calls callback.
   */
  test("add new students button works correctly", async () => {
    const { onAddNewStudents } = renderStudentGroupListTable();

    // Find add button
    const addButton = screen.getByRole("button", { name: /Add New Students/i });
    expect(addButton).toBeInTheDocument();

    // Click button
    await userEvent.click(addButton);

    // Check callback was called
    expect(onAddNewStudents).toHaveBeenCalledTimes(1);
  });

  /**
   * Test: Table handles special characters in student names.
   * Expectation: Names with special characters are displayed correctly.
   */
  test("handles special characters in student names", () => {
    const studentsWithSpecialChars = [
      { id: "s1", name: "José María García", groups: "Alpha" },
      { id: "s2", name: "N", groups: "Beta" },
      { id: "s3", name: "O'Connor, Patrick", groups: "Gamma" },
    ];

    renderStudentGroupListTable({ students: studentsWithSpecialChars });

    expect(screen.getByText("José María García")).toBeInTheDocument();
    expect(screen.getByText("N")).toBeInTheDocument();
    expect(screen.getByText("O'Connor, Patrick")).toBeInTheDocument();
  });

  /**
   * Test: Table updates when students prop changes.
   * Expectation: New student data is rendered when prop updates.
   */
  test("updates when students prop changes", () => {
    const { rerender } = renderStudentGroupListTable();

    // Initial state
    expect(screen.getByText("John Doe")).toBeInTheDocument();

    // Update with new students
    const newStudents = [
      { id: "s4", name: "Alice Wonder", groups: "Delta" },
    ];

    rerender(
      <StudentGroupListTable
        students={newStudents}
        loading={false}
        error=""
        showActionColumn={true}
        selectedGroupName="Delta"
        selectedGroupId="g2"
        onAddNewStudents={jest.fn()}
        onStudentRemoved={jest.fn()}
      />
    );

    // New student should be visible
    expect(screen.getByText("Alice Wonder")).toBeInTheDocument();
    expect(screen.queryByText("John Doe")).not.toBeInTheDocument();
  });

  /**
   * Test: Handles empty groups field gracefully.
   * Expectation: Students with no groups show appropriate display.
   */
  test("handles students with no groups", () => {
    const studentsNoGroups = [
      { id: "s1", name: "Unassigned Student", groups: "" },
      { id: "s2", name: "Another Student", groups: null },
    ];

    renderStudentGroupListTable({ students: studentsNoGroups });

    expect(screen.getByText("Unassigned Student")).toBeInTheDocument();
    expect(screen.getByText("Another Student")).toBeInTheDocument();
  });

  /**
   * Test: Remove button is disabled during loading state.
   * Expectation: Action buttons are disabled when table is loading.
   */
  test("disables actions during loading", () => {
    renderStudentGroupListTable({ loading: true });

    const removeButtons = screen.queryAllByRole("button", { name: /remove/i });
    removeButtons.forEach(button => {
      expect(button).toBeDisabled();
    });
  });

  /**
   * Test: Shows correct student count information.
   * Expectation: Table displays appropriate count or status information.
   */
  test("displays student count information", () => {
    renderStudentGroupListTable();

    // Should show some indication of the number of students
    // This depends on the actual implementation
    const rows = screen.getAllByRole("row");
    // Expecting header row + 3 student rows
    expect(rows).toHaveLength(4);
  });
});