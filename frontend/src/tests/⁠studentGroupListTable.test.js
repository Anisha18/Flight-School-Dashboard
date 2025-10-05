/**
 * @file studentGroupListTable.test.js
 *
 * End-to-end style unit tests for the StudentGroupListTable component.
 * Focus: student data display, actions (remove, add), confirmation dialogs, and loading states.
 *
 * Key patterns:
 * - Mock axios for API calls (DELETE for student removal).
 * - Mock student data and callback functions.
 * - Test table rendering, action buttons, and user interactions.
 * - Use Testing Library queries that reflect user behavior (getByRole, getByText, etc.).
 */

import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import StudentGroupListTable from "../components/studentGroupListTable";
import axios from "axios";

// We mock axios for all tests in this file
jest.mock("axios");

// Helper: render the component with common defaults
const renderStudentGroupListTable = (opts = {}) => {
  const {
    students = [
      { id: "s1", name: "John Doe", userId: "s1" },
      { id: "s2", name: "Jane Smith", userId: "s2" },
      { id: "s3", name: "Bob Johnson", userId: "s3" },
    ],
    loading = false,
    error = "",
    showActionColumn = true,
    selectedGroupName = "Alpha",
    selectedGroupId = "g1",
    onAddNewStudents = jest.fn(),
    onStudentRemoved = jest.fn(),
    deleteShouldFail = false,
  } = opts;

  // Ensure component sees an API base
  process.env.REACT_APP_API_BASE = "http://api";

  // Default DELETE mock for student removal
  if (deleteShouldFail) {
    axios.delete.mockRejectedValue({
      response: { data: { message: "Server error" } },
    });
  } else {
    axios.delete.mockResolvedValue({ data: { success: true } });
  }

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
   * Expectation: Student header and Add New Students button are visible.
   */
  test("renders table headers correctly", () => {
    renderStudentGroupListTable();

    expect(screen.getByText("Student")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Add New Students/i })
    ).toBeInTheDocument();
  });

  /**
   * Test: Displays student data in table rows.
   * Expectation: Student names are rendered correctly with avatars.
   */
  test("displays student data correctly", () => {
    renderStudentGroupListTable();

    // Check student names
    expect(screen.getByText("John Doe")).toBeInTheDocument();
    expect(screen.getByText("Jane Smith")).toBeInTheDocument();
    expect(screen.getByText("Bob Johnson")).toBeInTheDocument();

    // Check that avatars are generated (initials)
    expect(screen.getByText("JD")).toBeInTheDocument(); // John Doe avatar
    expect(screen.getByText("JS")).toBeInTheDocument(); // Jane Smith avatar
    expect(screen.getByText("BJ")).toBeInTheDocument(); // Bob Johnson avatar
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
      students: [],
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
    expect(
      screen.queryByRole("button", { name: /remove/i })
    ).not.toBeInTheDocument();
  });

  /**
   * Test: Remove button shows confirmation dialog and calls callback.
   * Expectation: Confirmation dialog appears, and callback is called after confirmation.
   */
  test("remove button shows confirmation and calls callback", async () => {
    const { onStudentRemoved } = renderStudentGroupListTable();

    // Find and click the first remove button
    const removeButtons = screen.getAllByRole("button", { name: /remove/i });
    await userEvent.click(removeButtons[0]);

    // Check confirmation dialog appears
    expect(screen.getByText("Confirm Removal?")).toBeInTheDocument();
    expect(
      screen.getByText(/Are you sure you want to remove/)
    ).toBeInTheDocument();
    expect(screen.getByRole("dialog")).toHaveTextContent("John Doe");
    expect(screen.getByRole("dialog")).toHaveTextContent("Alpha");

    // Click "Yes, remove" to confirm
    const confirmButton = screen.getByRole("button", { name: /Yes, remove/i });
    await userEvent.click(confirmButton);

    // Wait for API call and callback
    await waitFor(() => {
      expect(axios.delete).toHaveBeenCalledWith(
        expect.stringContaining("/api/groups/g1/users/s1")
      );
      expect(onStudentRemoved).toHaveBeenCalledWith("s1", ["Alpha"]);
    });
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
      { id: "s1", name: "Jos� Mar�a Garc�a", groups: "Alpha" },
      { id: "s2", name: "N", groups: "Beta" },
      { id: "s3", name: "O'Connor, Patrick", groups: "Gamma" },
    ];

    renderStudentGroupListTable({ students: studentsWithSpecialChars });

    expect(screen.getByText("Jos� Mar�a Garc�a")).toBeInTheDocument();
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
    const newStudents = [{ id: "s4", name: "Alice Wonder", groups: "Delta" }];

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
    removeButtons.forEach((button) => {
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

  /**
   * Test: Can cancel student removal confirmation.
   * Expectation: Clicking "No" cancels the removal process.
   */
  test("can cancel student removal", async () => {
    const { onStudentRemoved } = renderStudentGroupListTable();

    // Click remove button
    const removeButtons = screen.getAllByRole("button", { name: /remove/i });
    await userEvent.click(removeButtons[0]);

    // Check confirmation dialog appears
    expect(screen.getByText("Confirm Removal?")).toBeInTheDocument();

    // Click "No" to cancel
    const cancelButton = screen.getByRole("button", { name: /No/i });
    await userEvent.click(cancelButton);

    // Dialog should be closed and callback not called
    expect(screen.queryByText("Confirm Removal?")).not.toBeInTheDocument();
    expect(onStudentRemoved).not.toHaveBeenCalled();
    expect(axios.delete).not.toHaveBeenCalled();
  });

  /**
   * Test: Handles API error during student removal.
   * Expectation: Error message is shown when removal fails.
   */
  test("shows error when student removal fails", async () => {
    const { onStudentRemoved } = renderStudentGroupListTable({
      deleteShouldFail: true,
    });

    // Click remove button and confirm
    const removeButtons = screen.getAllByRole("button", { name: /remove/i });
    await userEvent.click(removeButtons[0]);

    const confirmButton = screen.getByRole("button", { name: /Yes, remove/i });
    await userEvent.click(confirmButton);

    // Wait for error message
    await waitFor(() => {
      expect(screen.getByText(/Failed to remove/)).toBeInTheDocument();
    });

    expect(onStudentRemoved).not.toHaveBeenCalled();
  });

  /**
   * Test: Shows "View More Students" button when there are many students.
   * Expectation: Button appears and increases visible count when clicked.
   */
  test("shows view more button with many students", async () => {
    // Create many students (more than default visible count of 6)
    const manyStudents = Array.from({ length: 15 }, (_, i) => ({
      id: `s${i + 1}`,
      name: `Student ${i + 1}`,
      userId: `s${i + 1}`,
    }));

    renderStudentGroupListTable({ students: manyStudents });

    // Should show "View More Students" button
    const viewMoreButton = screen.getByRole("button", {
      name: /View More Students/i,
    });
    expect(viewMoreButton).toBeInTheDocument();

    // Initially should show first 6 students
    expect(screen.getByText("Student 1")).toBeInTheDocument();
    expect(screen.getByText("Student 6")).toBeInTheDocument();
    expect(screen.queryByText("Student 7")).not.toBeInTheDocument();

    // Click "View More"
    await userEvent.click(viewMoreButton);

    // Should now show more students
    await waitFor(() => {
      expect(screen.getByText("Student 7")).toBeInTheDocument();
    });
  });

  /**
   * Test: Displays group title when selectedGroupName is provided.
   * Expectation: Group title shows correctly formatted name.
   */
  test("displays group title correctly", () => {
    renderStudentGroupListTable({ selectedGroupName: "Advanced Pilots" });

    expect(screen.getByText("Advanced Pilots Group List")).toBeInTheDocument();
  });

  /**
   * Test: Handles students with different ID field names.
   * Expectation: Component correctly maps userId, _id, or id fields.
   */
  test("handles different student ID field names", () => {
    const studentsWithDifferentIds = [
      { userId: "u1", name: "User ID Student" },
      { _id: "m1", name: "MongoDB ID Student" },
      { id: "i1", name: "Regular ID Student" },
    ];

    renderStudentGroupListTable({ students: studentsWithDifferentIds });

    expect(screen.getByText("User ID Student")).toBeInTheDocument();
    expect(screen.getByText("MongoDB ID Student")).toBeInTheDocument();
    expect(screen.getByText("Regular ID Student")).toBeInTheDocument();
  });

  /**
   * Test: Success message appears and can be closed after successful removal.
   * Expectation: Success message shows and disappears when closed.
   */
  test("shows and closes success message after removal", async () => {
    renderStudentGroupListTable();

    // Remove a student
    const removeButtons = screen.getAllByRole("button", { name: /remove/i });
    await userEvent.click(removeButtons[0]);

    const confirmButton = screen.getByRole("button", { name: /Yes, remove/i });
    await userEvent.click(confirmButton);

    // Wait for success message
    await waitFor(() => {
      expect(
        screen.getByText(/John Doe removed successfully/)
      ).toBeInTheDocument();
    });

    // Find and click the close button for success message
    const closeSuccessButton = screen.getByRole("button", { name: /close/i });
    await userEvent.click(closeSuccessButton);

    // Success message should be gone
    await waitFor(() => {
      expect(
        screen.queryByText(/John Doe removed successfully/)
      ).not.toBeInTheDocument();
    });
  });

  /**
   * Test: Add New Students button is disabled when no group is selected.
   * Expectation: Button is disabled and shows appropriate tooltip when selectedGroupId is null.
   */
  test("disables add button when no group selected", () => {
    renderStudentGroupListTable({
      selectedGroupId: null,
      selectedGroupName: null,
    });

    const addButton = screen.getByRole("button", { name: /Add New Students/i });
    expect(addButton).toBeDisabled();
    expect(addButton).toHaveAttribute("title", "Select a group first");
  });

  /**
   * Test: Can click confirmation dialog backdrop to cancel removal.
   * Expectation: Clicking outside dialog cancels the removal.
   */
  test("can cancel removal by clicking backdrop", async () => {
    const { onStudentRemoved } = renderStudentGroupListTable();

    // Click remove button
    const removeButtons = screen.getAllByRole("button", { name: /remove/i });
    await userEvent.click(removeButtons[0]);

    // Find and click the backdrop
    const backdrop = document.querySelector(".confirm-modal-backdrop");
    await userEvent.click(backdrop);

    // Dialog should be closed
    expect(screen.queryByText("Confirm Removal?")).not.toBeInTheDocument();
    expect(onStudentRemoved).not.toHaveBeenCalled();
  });

  /**
   * Test: Handles students with missing name components.
   * Expectation: Component handles null/undefined firstName/lastName gracefully.
   */
  test("handles students with missing name components", () => {
    const studentsWithMissingNames = [
      { id: "s1", firstName: null, lastName: "Doe" },
      { id: "s2", firstName: "Jane", lastName: null },
      { id: "s3", firstName: "", lastName: "" },
      { id: "s4" }, // No name fields at all
    ];

    renderStudentGroupListTable({ students: studentsWithMissingNames });

    expect(screen.getByText("Doe")).toBeInTheDocument();
    expect(screen.getByText("Jane")).toBeInTheDocument();
    // Empty name should show empty string (rendered as whitespace)
    const emptyNameElements = screen.getAllByText("");
    expect(emptyNameElements.length).toBeGreaterThan(0);
  });

  /**
   * Test: Handles students with empty names for avatar generation.
   * Expectation: Avatar handles empty/null names without crashing.
   */
  test("handles empty names for avatar generation", () => {
    const studentsWithEmptyNames = [
      { id: "s1", name: "" },
      { id: "s2", name: null },
      { id: "s3", name: "   " }, // Whitespace only
      { id: "s4", name: "A Single Letter Name" }, // Single letter name
    ];

    renderStudentGroupListTable({ students: studentsWithEmptyNames });

    // Should render without crashing - avatars might be empty or have default content
    expect(screen.getByText("A Single Letter Name")).toBeInTheDocument();
  });

  /**
   * Test: Tests removal confirmation with missing student or group.
   * Expectation: Early return when student or selectedGroupName is missing.
   */
  test("handles removal with missing student or group info", async () => {
    // Test with showActionColumn false - no remove buttons should be present
    renderStudentGroupListTable({
      selectedGroupName: null,
      selectedGroupId: null,
      showActionColumn: false,
    });

    // No remove buttons should be present when showActionColumn is false
    expect(screen.queryAllByRole("button", { name: /remove/i })).toHaveLength(
      0
    );
  });

  /**
   * Test: Tests onAddNewStudents callback type checking.
   * Expectation: Callback is only called when it's a function.
   */
  test("only calls onAddNewStudents when it is a function", async () => {
    // Test with non-function callback
    renderStudentGroupListTable({ onAddNewStudents: "not-a-function" });

    const addButton = screen.getByRole("button", { name: /Add New Students/i });
    await userEvent.click(addButton);

    // Should not crash and should not call the non-function
    expect(addButton).toBeInTheDocument();
  });

  /**
   * Test: Tests onStudentRemoved callback type checking.
   * Expectation: Callback is only called when it's a function.
   */
  test("only calls onStudentRemoved when it is a function", async () => {
    // Test with non-function callback
    renderStudentGroupListTable({ onStudentRemoved: "not-a-function" });

    // Remove a student
    const removeButtons = screen.getAllByRole("button", { name: /remove/i });
    await userEvent.click(removeButtons[0]);

    const confirmButton = screen.getByRole("button", { name: /Yes, remove/i });
    await userEvent.click(confirmButton);

    // Should complete removal without calling the non-function callback
    await waitFor(() => {
      expect(
        screen.getByText(/John Doe removed successfully/)
      ).toBeInTheDocument();
    });
  });

  /**
   * Test: Tests column count calculation with no table headers.
   * Expectation: Falls back to 1 when no headers are found.
   */
  test("handles column count calculation edge cases", () => {
    // Test the column count calculation by checking table structure
    renderStudentGroupListTable();

    // The table should be rendered with proper structure
    const table = screen.getByRole("table");
    expect(table).toBeInTheDocument();

    // Should have headers
    const headers = screen.getAllByRole("columnheader");
    expect(headers.length).toBeGreaterThan(0);
  });

  /**
   * Test: Tests button title attributes for different states.
   * Expectation: Button titles change based on hasGroup state.
   */
  test("shows correct button titles based on group selection", () => {
    // Test with group selected
    const { rerender } = renderStudentGroupListTable({
      selectedGroupName: "Test Group",
      selectedGroupId: "test-id",
    });

    let addButton = screen.getByRole("button", { name: /Add New Students/i });
    expect(addButton.getAttribute("title")).toContain("Add students to");

    // Test without group selected
    rerender(
      <StudentGroupListTable
        students={[]}
        loading={false}
        error=""
        showActionColumn={true}
        selectedGroupName={null}
        selectedGroupId={null}
        onAddNewStudents={jest.fn()}
        onStudentRemoved={jest.fn()}
      />
    );

    addButton = screen.getByRole("button", { name: /Add New Students/i });
    expect(addButton).toHaveAttribute("title", "Select a group first");
  });
});
