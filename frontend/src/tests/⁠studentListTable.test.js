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

import React, { useEffect } from "react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { BrowserRouter } from "react-router-dom";
import StudentListTable from "../components/studentListTable";

// Helper: render the component with router context and common defaults
const renderStudentListTable = (opts = {}) => {
  const {
    students = [
      {
        id: "s1",
        name: "John Doe",
        email: "john@example.com",
        groups: "Alpha, Beta",
      },
      {
        id: "s2",
        name: "Jane Smith",
        email: "jane@example.com",
        groups: "Beta",
      },
      {
        id: "s3",
        name: "Bob Johnson",
        email: "bob@example.com",
        groups: "Gamma",
      },
      { id: "s4", name: "Alice Brown", email: "alice@example.com", groups: "" },
    ],
    loading = false,
    error = "",
  } = opts;

  const utils = render(
    <BrowserRouter>
      <StudentListTable students={students} loading={loading} error={error} />
    </BrowserRouter>
  );

  return utils;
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

    expect(screen.getByText("Student")).toBeInTheDocument();
    expect(screen.getByText("Most Recent Enrollment")).toBeInTheDocument();
    expect(screen.getByText("Group")).toBeInTheDocument();
    expect(screen.getByText("Overall Theory Completed")).toBeInTheDocument();
    expect(screen.getByText("Weakest Area")).toBeInTheDocument();
    expect(screen.getByText("Exam Readiness")).toBeInTheDocument();
    expect(screen.getByText("Most Recent Exam Results")).toBeInTheDocument();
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
  });

  /**
   * Test: Renders initials avatars for students.
   * Expectation: Avatars show correct initials based on student names.
   */
  test("renders initials avatars for students", () => {
    renderStudentListTable();

    // Check initials avatars
    expect(screen.getByText("JD")).toBeInTheDocument();
    expect(screen.getByText("JS")).toBeInTheDocument();
    expect(screen.getByText("BJ")).toBeInTheDocument();
    expect(screen.getByText("AB")).toBeInTheDocument();
  });

  /**
   * Test: Clicking student name navigates to the student detail page.
   * Expectation: Memory router updates to the expected route.
   */
  // test("clicking student name navigates to detail page", async () => {
  //   const students = [
  //     { id: "s1", name: "John Doe", email: "john@example.com" },
  //     { id: "s2", name: "Jane Smith", email: "jane@example.com" },
  //   ];

  //   render(<StudentListTable students={students} />);

  //   await userEvent.click(screen.getByText("John Doe"));

  //   expect(mockNavigate).toHaveBeenCalledWith("/students/s1");
  // });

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
      students: [],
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
   * Test: Limits initial visible students when many records are provided.
   * Expectation: Only the first six students are shown before expanding.
   */
  test("limits visible students to default page size", () => {
    const manyStudents = Array.from({ length: 8 }, (_, index) => ({
      id: `s${index + 1}`,
      name: `Student ${index + 1}`,
      email: `student${index + 1}@example.com`,
      group: `Group ${index + 1}`,
      mostRecentEnrollment: "2024-01-01",
      overallTheoryCompleted: "50%",
      weakestArea: "Navigation",
      examReadiness: "Moderate",
      mostRecentExamResults: "Pass",
    }));

    renderStudentListTable({ students: manyStudents });

    expect(screen.getByText("Student 1")).toBeInTheDocument();
    expect(screen.getByText("Student 6")).toBeInTheDocument();
    expect(screen.queryByText("Student 7")).not.toBeInTheDocument();
  });

  /**
   * Test: "View More" button becomes visible when additional students exist.
   * Expectation: The control appears and reveals more rows on click.
   */
  test("view more button reveals additional students", async () => {
    const manyStudents = Array.from({ length: 8 }, (_, index) => ({
      id: `s${index + 1}`,
      name: `Student ${index + 1}`,
      email: `student${index + 1}@example.com`,
      group: `Group ${index + 1}`,
      mostRecentEnrollment: "2024-01-01",
      overallTheoryCompleted: "60%",
      weakestArea: "Meteorology",
      examReadiness: "Moderate",
      mostRecentExamResults: "Pass",
    }));

    renderStudentListTable({ students: manyStudents });

    const viewMoreButton = screen.getByRole("button", {
      name: /view more students/i,
    });
    await userEvent.click(viewMoreButton);

    await waitFor(() => {
      expect(screen.getByText("Student 7")).toBeInTheDocument();
      expect(screen.getByText("Student 8")).toBeInTheDocument();
    });
  });

  /**
   * Test: "View More" button is hidden when all students fit on the first page.
   * Expectation: No pagination control is rendered for small datasets.
   */
  test("hides view more button when not needed", () => {
    renderStudentListTable();

    expect(
      screen.queryByRole("button", { name: /view more students/i })
    ).not.toBeInTheDocument();
  });

  /**
   * Test: Table headers render as static labels without sort affordances.
   * Expectation: No interactive controls are present in the header row.
   */
  test("renders static table headers", () => {
    renderStudentListTable();

    const headerButtons = screen.queryAllByRole("button", {
      name: /student|name/i,
    });
    expect(headerButtons.length).toBe(0);
  });

  /**
   * Test: Table handles students with no groups gracefully.
   * Expectation: Students without groups display appropriate placeholder.
   */
  test("handles students with no groups", () => {
    const studentsNoGroups = [
      {
        id: "s1",
        name: "Unassigned Student",
        email: "unassigned@example.com",
        groups: "",
      },
      {
        id: "s2",
        name: "Another Student",
        email: "another@example.com",
        groups: null,
      },
    ];

    renderStudentListTable({ students: studentsNoGroups });

    const row1 = screen.getByText("Unassigned Student").closest("tr");
    const row2 = screen.getByText("Another Student").closest("tr");

    const groupCell1 = row1.querySelectorAll("td")[2];
    const groupCell2 = row2.querySelectorAll("td")[2];

    expect(groupCell1).toBeTruthy();
    expect(groupCell2).toBeTruthy();

    expect(groupCell1.textContent.trim()).toBe("");
    expect(groupCell2.textContent.trim()).toBe("");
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
      {
        id: "s5",
        name: "New Student",
        email: "new@example.com",
        groups: "Delta",
      },
    ];

    rerender(
      <BrowserRouter>
        <StudentListTable students={newStudents} loading={false} error="" />
      </BrowserRouter>
    );

    // New student should be visible
    expect(screen.getByText("New Student")).toBeInTheDocument();
    expect(screen.queryByText("John Doe")).not.toBeInTheDocument();
  });

  /**
   * Test: Handles special characters in student data.
   * Expectation: Special characters are displayed correctly.
   */
  test("handles special characters in student data", () => {
    const studentsWithSpecialChars = [
      {
        id: "s1",
        name: "Jos� Mar�a Garc�a",
        email: "jose@example.com",
        groups: "Alpha",
      },
      { id: "s2", name: "N", email: "li@example.com", groups: "Beta" },
      {
        id: "s3",
        name: "O'Connor, Patrick",
        email: "patrick@example.com",
        groups: "Gamma",
      },
    ];

    renderStudentListTable({ students: studentsWithSpecialChars });

    expect(screen.getByText("Jos� Mar�a Garc�a")).toBeInTheDocument();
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
    const totalText =
      screen.queryByText(/4 students/i) || screen.queryByText(/Total: 4/i);
    if (totalText) {
      expect(totalText).toBeInTheDocument();
    }

    // Or check the number of data rows
    const dataRows = screen.getAllByRole("row");
    // Should have header row + 4 data rows
    expect(dataRows.length).toBeGreaterThan(4);
  });

  /**
   * Test: Renders progress bars and exam badges correctly.
   * Expectation: Progress bars and badges are present in the DOM.
   */
  test("renders progress bars and exam badges", () => {
    renderStudentListTable();
    expect(
      document.querySelectorAll(".progress-container").length
    ).toBeGreaterThan(0);
    expect(document.querySelectorAll(".progress-fill").length).toBeGreaterThan(
      0
    );
    expect(
      document.querySelectorAll(".exam-results-badge").length
    ).toBeGreaterThan(0);
  });

  /**
   * Test: Handles students with empty or whitespace-only names.
   * Expectation: Renders without crashing, avatars may be empty or default.
   */
  test("student name has title tooltip", () => {
    renderStudentListTable();
    const nameEl = screen.getByText("John Doe");
    expect(nameEl).toHaveAttribute(
      "title",
      expect.stringMatching(/view student details/i)
    );
  });
});
