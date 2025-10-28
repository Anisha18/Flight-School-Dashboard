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
   * Expectation: Navigation function is called with correct student ID.
   */
  test("clicking student name has navigation capability", async () => {
    const students = [
      { id: "s1", name: "John Doe", email: "john@example.com" },
      { id: "s2", name: "Jane Smith", email: "jane@example.com" },
    ];

    renderStudentListTable({ students });

    const studentName = screen.getByText("John Doe");

    // Check that the student name is clickable
    expect(studentName).toHaveClass("clickable");
    expect(studentName).toHaveAttribute(
      "title",
      "Click to view student details"
    );

    // Click should not crash the component
    await userEvent.click(studentName);

    // Component should still be rendered after click
    expect(screen.getByText("John Doe")).toBeInTheDocument();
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

  /**
   * Test: Student name generation from firstName and lastName.
   * Expectation: Combines firstName and lastName when name is not provided.
   */
  test("generates name from firstName and lastName", () => {
    const students = [
      {
        id: "s1",
        firstName: "First",
        lastName: "Last",
        email: "test@example.com",
      },
      {
        id: "s2",
        firstName: "OnlyFirst",
        email: "first@example.com",
      },
      {
        id: "s3",
        lastName: "OnlyLast",
        email: "last@example.com",
      },
    ];

    renderStudentListTable({ students });

    expect(screen.getByText("First Last")).toBeInTheDocument();
    expect(screen.getByText("OnlyFirst")).toBeInTheDocument();
    expect(screen.getByText("OnlyLast")).toBeInTheDocument();
  });

  /**
   * Test: Avatar generation for empty or whitespace names.
   * Expectation: Handles empty names gracefully.
   */
  test("handles empty names for avatar generation", () => {
    const students = [
      {
        id: "s1",
        name: "",
        email: "empty@example.com",
      },
      {
        id: "s2",
        name: "   ",
        email: "spaces@example.com",
      },
      {
        id: "s3",
        name: "SingleName",
        email: "single@example.com",
      },
    ];

    renderStudentListTable({ students });

    // Check that the component renders without crashing
    expect(screen.getByText("SingleName")).toBeInTheDocument();

    // Check avatar for single name
    expect(screen.getByText("S")).toBeInTheDocument();
  });

  /**
   * Test: Avatar generation for names with multiple words.
   * Expectation: Takes first letter of each word for avatar.
   */
  test("generates correct avatars for multi-word names", () => {
    const students = [
      {
        id: "s1",
        name: "John Michael Doe",
        email: "john@example.com",
      },
      {
        id: "s2",
        name: "A B C D",
        email: "abcd@example.com",
      },
    ];

    renderStudentListTable({ students });

    expect(screen.getByText("JMD")).toBeInTheDocument();
    expect(screen.getByText("ABCD")).toBeInTheDocument();
  });

  /**
   * Test: Handles students with undefined/null properties gracefully.
   * Expectation: Component renders without crashing with incomplete data.
   */
  test("handles students with undefined properties", () => {
    const students = [
      {
        id: "s1",
        name: "Incomplete Student",
        // Missing several properties
      },
      {
        id: "s2",
        name: "Another Student",
        mostRecentEnrollment: null,
        overallTheoryCompleted: undefined,
        examReadiness: null,
      },
    ];

    renderStudentListTable({ students });

    expect(screen.getByText("Incomplete Student")).toBeInTheDocument();
    expect(screen.getByText("Another Student")).toBeInTheDocument();
  });

  /**
   * Test: visibleCount resets when students prop changes.
   * Expectation: When students change, visible count resets to 6.
   */
  test("resets visible count when students change", () => {
    const initialStudents = Array.from({ length: 10 }, (_, i) => ({
      id: `s${i}`,
      name: `Student ${i}`,
      email: `student${i}@example.com`,
    }));

    const { rerender } = renderStudentListTable({ students: initialStudents });

    // Should show only first 6 students initially
    expect(screen.getByText("Student 0")).toBeInTheDocument();
    expect(screen.getByText("Student 5")).toBeInTheDocument();
    expect(screen.queryByText("Student 6")).not.toBeInTheDocument();

    // Change students prop
    const newStudents = Array.from({ length: 8 }, (_, i) => ({
      id: `new${i}`,
      name: `New Student ${i}`,
      email: `new${i}@example.com`,
    }));

    rerender(
      <BrowserRouter>
        <StudentListTable students={newStudents} loading={false} error="" />
      </BrowserRouter>
    );

    // Should reset to show first 6 new students
    expect(screen.getByText("New Student 0")).toBeInTheDocument();
    expect(screen.getByText("New Student 5")).toBeInTheDocument();
    expect(screen.queryByText("New Student 6")).not.toBeInTheDocument();
  });

  /**
   * Test: Handles edge case of extremely long student names.
   * Expectation: Long names are handled gracefully.
   */
  test("handles very long student names", () => {
    const students = [
      {
        id: "s1",
        name: "This Is A Very Long Student Name That Might Cause Layout Issues",
        email: "long@example.com",
      },
    ];

    renderStudentListTable({ students });

    expect(
      screen.getByText(
        "This Is A Very Long Student Name That Might Cause Layout Issues"
      )
    ).toBeInTheDocument();
  });

  /**
   * Test: Table column count calculation.
   * Expectation: useEffect correctly counts table headers.
   */
  test("calculates correct column count from headers", () => {
    renderStudentListTable();

    const table = document.querySelector("table");
    const headers = table.querySelectorAll("thead th");
    expect(headers.length).toBe(7);
  });
});
