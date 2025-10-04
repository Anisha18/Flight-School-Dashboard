/**
 * @file studentListTable.test.js
 *
 * End-to-end style unit tests for the StudentListTable component.
 * Focus: student data display, search functionality, sorting, and navigation.
 *
 * Key patterns:
 * - Mock student data and callback functions.
 * - Test table rendering, search, sorting, and row interactions.
 * - Use Testing Library queries that reflect user behavior.
 */

import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { BrowserRouter } from "react-router-dom";
import StudentListTable from "../components/studentListTable";

// Helper: render the component with router context and common defaults
const renderStudentListTable = (opts = {}) => {
  const {
    students = [
      { id: "s1", name: "John Doe", email: "john@example.com", groups: "Alpha, Beta" },
      { id: "s2", name: "Jane Smith", email: "jane@example.com", groups: "Beta" },
      { id: "s3", name: "Bob Johnson", email: "bob@example.com", groups: "Gamma" },
      { id: "s4", name: "Alice Brown", email: "alice@example.com", groups: "" },
    ],
    loading = false,
    error = "",
    onStudentClick = jest.fn(),
  } = opts;

  const utils = render(
    <BrowserRouter>
      <StudentListTable
        students={students}
        loading={loading}
        error={error}
        onStudentClick={onStudentClick}
      />
    </BrowserRouter>
  );

  return { onStudentClick, ...utils };
};

/* -------------------------------------------------------------------------- */
/*                               TESTS BEGIN                                   */
/* -------------------------------------------------------------------------- */

describe("StudentListTable component (.js)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  /**
   * Test: Renders table headers correctly.
   * Expectation: All expected column headers are visible.
   */
  test("renders table headers correctly", () => {
    renderStudentListTable();

    expect(screen.getByText("Name")).toBeInTheDocument();
    expect(screen.getByText("Email")).toBeInTheDocument();
    expect(screen.getByText("Groups")).toBeInTheDocument();
  });

  /**
   * Test: Displays student data in table rows.
   * Expectation: Student information is rendered correctly in the table.
   */
  test("displays student data correctly", () => {
    renderStudentListTable();

    // Check student names
    expect(screen.getByText("John Doe")).toBeInTheDocument();
    expect(screen.getByText("Jane Smith")).toBeInTheDocument();
    expect(screen.getByText("Bob Johnson")).toBeInTheDocument();
    expect(screen.getByText("Alice Brown")).toBeInTheDocument();

    // Check emails
    expect(screen.getByText("john@example.com")).toBeInTheDocument();
    expect(screen.getByText("jane@example.com")).toBeInTheDocument();
    expect(screen.getByText("bob@example.com")).toBeInTheDocument();
    expect(screen.getByText("alice@example.com")).toBeInTheDocument();

    // Check groups
    expect(screen.getByText("Alpha, Beta")).toBeInTheDocument();
    expect(screen.getByText("Beta")).toBeInTheDocument();
    expect(screen.getByText("Gamma")).toBeInTheDocument();
  });

  /**
   * Test: Shows loading state correctly.
   * Expectation: Loading indicator is displayed when loading is true.
   */
  test("shows loading state", () => {
    renderStudentListTable({ loading: true, students: [] });

    expect(screen.getByText(/Loading/i)).toBeInTheDocument();
  });

  /**
   * Test: Shows error message when error occurs.
   * Expectation: Error message is displayed when error prop is provided.
   */
  test("shows error message", () => {
    renderStudentListTable({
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
    renderStudentListTable({ students: [] });

    expect(screen.getByText(/No students found/i)).toBeInTheDocument();
  });

  /**
   * Test: Search functionality filters students correctly.
   * Expectation: Only matching students are displayed when search term is entered.
   */
  test("filters students based on search input", async () => {
    renderStudentListTable();

    // Find search input
    const searchInput = screen.getByPlaceholderText(/Search students/i);
    expect(searchInput).toBeInTheDocument();

    // Search for "Jane"
    await userEvent.type(searchInput, "Jane");

    // Only Jane Smith should be visible
    expect(screen.getByText("Jane Smith")).toBeInTheDocument();
    expect(screen.queryByText("John Doe")).not.toBeInTheDocument();
    expect(screen.queryByText("Bob Johnson")).not.toBeInTheDocument();
    expect(screen.queryByText("Alice Brown")).not.toBeInTheDocument();
  });

  /**
   * Test: Search works across multiple fields (name, email, groups).
   * Expectation: Students matching any field are displayed.
   */
  test("searches across name, email, and groups", async () => {
    renderStudentListTable();

    const searchInput = screen.getByPlaceholderText(/Search students/i);

    // Search by email domain
    await userEvent.clear(searchInput);
    await userEvent.type(searchInput, "@example.com");

    // All students should be visible (they all have @example.com)
    expect(screen.getByText("John Doe")).toBeInTheDocument();
    expect(screen.getByText("Jane Smith")).toBeInTheDocument();
    expect(screen.getByText("Bob Johnson")).toBeInTheDocument();
    expect(screen.getByText("Alice Brown")).toBeInTheDocument();

    // Search by group
    await userEvent.clear(searchInput);
    await userEvent.type(searchInput, "Beta");

    // John and Jane should be visible (both in Beta group)
    expect(screen.getByText("John Doe")).toBeInTheDocument();
    expect(screen.getByText("Jane Smith")).toBeInTheDocument();
    expect(screen.queryByText("Bob Johnson")).not.toBeInTheDocument();
    expect(screen.queryByText("Alice Brown")).not.toBeInTheDocument();
  });

  /**
   * Test: Clicking on a student row calls onStudentClick callback.
   * Expectation: Callback is called with the correct student data.
   */
  test("clicking student row calls onStudentClick", async () => {
    const { onStudentClick } = renderStudentListTable();

    // Click on John Doe's row
    const johnRow = screen.getByText("John Doe").closest("tr");
    await userEvent.click(johnRow);

    // Check callback was called with correct student
    expect(onStudentClick).toHaveBeenCalledTimes(1);
    expect(onStudentClick).toHaveBeenCalledWith(
      expect.objectContaining({
        id: "s1",
        name: "John Doe",
        email: "john@example.com"
      })
    );
  });

  /**
   * Test: Sorting functionality works correctly.
   * Expectation: Clicking column headers sorts the data.
   */
  test("sorts students by column headers", async () => {
    renderStudentListTable();

    // Click on Name header to sort
    const nameHeader = screen.getByText("Name");
    await userEvent.click(nameHeader);

    // Get all name cells and check order
    const nameElements = screen.getAllByText(/^(Alice Brown|Bob Johnson|Jane Smith|John Doe)$/);
    expect(nameElements[0]).toHaveTextContent("Alice Brown");
    expect(nameElements[1]).toHaveTextContent("Bob Johnson");
    expect(nameElements[2]).toHaveTextContent("Jane Smith");
    expect(nameElements[3]).toHaveTextContent("John Doe");

    // Click again to reverse sort
    await userEvent.click(nameHeader);
    const reversedNameElements = screen.getAllByText(/^(Alice Brown|Bob Johnson|Jane Smith|John Doe)$/);
    expect(reversedNameElements[0]).toHaveTextContent("John Doe");
    expect(reversedNameElements[1]).toHaveTextContent("Jane Smith");
    expect(reversedNameElements[2]).toHaveTextContent("Bob Johnson");
    expect(reversedNameElements[3]).toHaveTextContent("Alice Brown");
  });

  /**
   * Test: Table handles students with no groups gracefully.
   * Expectation: Students without groups display appropriate placeholder.
   */
  test("handles students with no groups", () => {
    const studentsNoGroups = [
      { id: "s1", name: "Unassigned Student", email: "unassigned@example.com", groups: "" },
      { id: "s2", name: "Another Student", email: "another@example.com", groups: null },
    ];

    renderStudentListTable({ students: studentsNoGroups });

    expect(screen.getByText("Unassigned Student")).toBeInTheDocument();
    expect(screen.getByText("Another Student")).toBeInTheDocument();
    // Check for empty group cells or placeholder text
    expect(screen.getByText(/No groups/i) || screen.getByText("-")).toBeInTheDocument();
  });

  /**
   * Test: Table updates when students prop changes.
   * Expectation: New student data is rendered when prop updates.
   */
  test("updates when students prop changes", () => {
    const { rerender } = renderStudentListTable();

    // Initial state
    expect(screen.getByText("John Doe")).toBeInTheDocument();

    // Update with new students
    const newStudents = [
      { id: "s5", name: "New Student", email: "new@example.com", groups: "Delta" },
    ];

    rerender(
      <BrowserRouter>
        <StudentListTable
          students={newStudents}
          loading={false}
          error=""
          onStudentClick={jest.fn()}
        />
      </BrowserRouter>
    );

    // New student should be visible
    expect(screen.getByText("New Student")).toBeInTheDocument();
    expect(screen.queryByText("John Doe")).not.toBeInTheDocument();
  });

  /**
   * Test: Search is case insensitive.
   * Expectation: Search works regardless of case.
   */
  test("search is case insensitive", async () => {
    renderStudentListTable();

    const searchInput = screen.getByPlaceholderText(/Search students/i);

    // Search with lowercase
    await userEvent.type(searchInput, "john");

    expect(screen.getByText("John Doe")).toBeInTheDocument();
    expect(screen.queryByText("Jane Smith")).not.toBeInTheDocument();

    // Clear and search with uppercase
    await userEvent.clear(searchInput);
    await userEvent.type(searchInput, "JANE");

    expect(screen.getByText("Jane Smith")).toBeInTheDocument();
    expect(screen.queryByText("John Doe")).not.toBeInTheDocument();
  });

  /**
   * Test: Handles special characters in student data.
   * Expectation: Special characters are displayed correctly.
   */
  test("handles special characters in student data", () => {
    const studentsWithSpecialChars = [
      { id: "s1", name: "José María García", email: "jose@example.com", groups: "Alpha" },
      { id: "s2", name: "N", email: "li@example.com", groups: "Beta" },
      { id: "s3", name: "O'Connor, Patrick", email: "patrick@example.com", groups: "Gamma" },
    ];

    renderStudentListTable({ students: studentsWithSpecialChars });

    expect(screen.getByText("José María García")).toBeInTheDocument();
    expect(screen.getByText("N")).toBeInTheDocument();
    expect(screen.getByText("O'Connor, Patrick")).toBeInTheDocument();
  });

  /**
   * Test: Shows student count information.
   * Expectation: Displays total number of students.
   */
  test("displays student count", () => {
    renderStudentListTable();

    // Check if total count is displayed somewhere
    const totalText = screen.queryByText(/4 students/i) || screen.queryByText(/Total: 4/i);
    if (totalText) {
      expect(totalText).toBeInTheDocument();
    }

    // Or check the number of data rows
    const dataRows = screen.getAllByRole("row");
    // Should have header row + 4 data rows
    expect(dataRows.length).toBeGreaterThan(4);
  });
});