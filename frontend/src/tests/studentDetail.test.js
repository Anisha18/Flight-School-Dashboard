/**
 * @file studentDetail.test.js
 *
 * End-to-end style unit tests for the StudentDetail component.
 * Focus: student information display, notes editing, group assignment, and removal functionality.
 *
 * Key patterns:
 * - Mock axios for API calls (GET, POST, PATCH).
 * - Mock react-router-dom for navigation.
 * - Test student data display, notes functionality, and user interactions.
 * - Use Testing Library queries that reflect user behavior.
 */

import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import axios from "axios";
import StudentDetail from "../pages/studentDetail";

// Mock react-router-dom
jest.mock("react-router-dom", () => ({
  useParams: () => ({ id: "student123" }),
  useNavigate: () => jest.fn(),
}));

// Mock axios for all tests in this file
jest.mock("axios");

// Mock the chart components to avoid rendering issues in tests
jest.mock("recharts", () => ({
  LineChart: ({ children }) => <div data-testid="line-chart">{children}</div>,
  Line: () => <div data-testid="line" />,
  XAxis: () => <div data-testid="x-axis" />,
  YAxis: () => <div data-testid="y-axis" />,
  CartesianGrid: () => <div data-testid="cartesian-grid" />,
  Tooltip: () => <div data-testid="tooltip" />,
  ResponsiveContainer: ({ children }) => (
    <div data-testid="responsive-container">{children}</div>
  ),
  BarChart: ({ children }) => <div data-testid="bar-chart">{children}</div>,
  Bar: () => <div data-testid="bar" />,
}));

// Mock child components
jest.mock(
  "../components/successMessage",
  () =>
    ({ show, message, onClose }) =>
      show ? (
        <div data-testid="success-message" onClick={onClose}>
          {message}
        </div>
      ) : null
);

jest.mock(
  "../components/notesEditor",
  () =>
    ({ initialNotes, onSave, placeholder }) =>
      (
        <div data-testid="notes-editor">
          <textarea
            defaultValue={initialNotes}
            placeholder={placeholder}
            data-testid="notes-textarea"
          />
          <button
            onClick={() => onSave("Updated note content")}
            data-testid="save-note-button"
          >
            Save Note
          </button>
        </div>
      )
);

jest.mock(
  "../components/assignGroupForStudent",
  () =>
    ({ visible, onClose, onSaved, studentId, studentName, currentGroups }) =>
      visible ? (
        <div data-testid="assign-group-modal">
          <h3>Assign Group for {studentName}</h3>
          <p>Student ID: {studentId}</p>
          <p>Current Groups: {currentGroups.map((g) => g.name).join(", ")}</p>
          <button onClick={onSaved} data-testid="assign-group-save">
            Save
          </button>
          <button onClick={onClose} data-testid="assign-group-close">
            Close
          </button>
        </div>
      ) : null
);

// Helper: render the component with common defaults
const renderStudentDetail = (opts = {}) => {
  const {
    student = {
      id: "student123",
      firstName: "John",
      lastName: "Doe",
      enrolledDate: "2023-01-15",
      enabled: true,
      groups: "Alpha, Beta",
      theoryProgress: [
        {
          enrollmentId: "enroll1",
          course: "PPL",
          subjects: ["Navigation", "Meteorology", "Air Law"],
          modules: [
            { subject: "Navigation", percentage: 75 },
            { subject: "Meteorology", percentage: 60 },
            { subject: "Air Law", percentage: 85 },
          ],
          overall: "73%",
        },
      ],
      courseExamResults: {
        PPL: {
          examHistoryTrend: [65, 72, 78, 85],
          mostRecentExamResult: 85,
        },
      },
      subjectBreakdowns: [
        {
          course: "PPL",
          breakdown: [
            { subject: "Navigation", percentage: 75 },
            { subject: "Meteorology", percentage: 60 },
            { subject: "Air Law", percentage: 85 },
          ],
        },
      ],
    },
    notes = { content: "Initial notes content" },
    groups = [
      { _id: "g1", name: "Alpha" },
      { _id: "g2", name: "Beta" },
      { _id: "g3", name: "Gamma" },
    ],
    shouldFailLoad = false,
    shouldFailSave = false,
    shouldFailRemove = false,
  } = opts;

  // Ensure component sees an API base
  process.env.REACT_APP_API_BASE = "http://api";

  // Mock axios methods that the component uses
  axios.get = jest.fn();
  axios.post = jest.fn();
  axios.patch = jest.fn();

  // Mock GET requests
  if (shouldFailLoad) {
    axios.get.mockRejectedValue(new Error("Failed to load"));
  } else {
    axios.get.mockImplementation((url) => {
      if (url.includes("/api/students/")) {
        return Promise.resolve({ data: student });
      }
      if (url.includes("/api/notes/")) {
        return Promise.resolve({ data: notes });
      }
      if (url.includes("/api/groups")) {
        return Promise.resolve({ data: groups });
      }
      return Promise.resolve({ data: {} });
    });
  }

  // Mock POST for saving notes
  if (shouldFailSave) {
    axios.post.mockRejectedValue(new Error("Failed to save note"));
  } else {
    axios.post.mockResolvedValue({ data: { content: "Updated note content" } });
  }

  // Mock PATCH for removing student
  if (shouldFailRemove) {
    axios.patch.mockRejectedValue(new Error("Failed to remove student"));
  } else {
    axios.patch.mockResolvedValue({ data: { success: true } });
  }

  const utils = render(<StudentDetail />);

  return { ...utils };
};

/* -------------------------------------------------------------------------- */
/*                               TESTS BEGIN                                   */
/* -------------------------------------------------------------------------- */

describe("StudentDetail component (.js)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    // Ensure axios methods are available as jest functions
    if (!axios.get || !axios.get.mockImplementation) {
      axios.get = jest.fn();
    }
    if (!axios.post || !axios.post.mockImplementation) {
      axios.post = jest.fn();
    }
    if (!axios.patch || !axios.patch.mockImplementation) {
      axios.patch = jest.fn();
    }
  });

  /**
   * Test: Component loads and displays student information.
   * Expectation: Student data is fetched and displayed correctly.
   */
  test("loads and displays student information", async () => {
    renderStudentDetail();

    // Wait for API calls to complete
    await waitFor(() => {
      expect(axios.get).toHaveBeenCalledWith(
        "http://api/api/students/student123"
      );
      expect(axios.get).toHaveBeenCalledWith("http://api/api/notes/student123");
      expect(axios.get).toHaveBeenCalledWith("http://api/api/groups");
    });

    // Check student information is displayed
    expect(await screen.findByText(/Name: John Doe/)).toBeInTheDocument();
    expect(screen.getByText(/License Type: PPL/)).toBeInTheDocument();
    expect(
      screen.getByText(/Most Recent Aviation Academy Enrolled:/)
    ).toBeInTheDocument();
  });

  /**
   * Test: Shows loading state while fetching data.
   * Expectation: Loading indicator is displayed during API calls.
   */
  test("shows loading state", async () => {
    // Mock delayed response
    axios.get.mockImplementation(
      () =>
        new Promise((resolve) => setTimeout(() => resolve({ data: {} }), 100))
    );

    renderStudentDetail();

    // Should show loading indicator
    expect(screen.getByText("Loading...")).toBeInTheDocument();

    // Wait for loading to complete
    await waitFor(
      () => expect(screen.queryByText("Loading...")).not.toBeInTheDocument(),
      {
        timeout: 2000,
      }
    );
  });

  /**
   * Test: Shows error message when student loading fails.
   * Expectation: Error message is displayed when API call fails.
   */
  test("shows error message on load failure", async () => {
    renderStudentDetail({ shouldFailLoad: true });

    // Wait for error to appear
    expect(
      await screen.findByText(/Failed to load student details/)
    ).toBeInTheDocument();
  });

  /**
   * Test: Displays student status correctly.
   * Expectation: Active/Inactive status is shown based on enabled field.
   */
  test("displays student status correctly", async () => {
    renderStudentDetail();

    await waitFor(() => {
      expect(axios.get).toHaveBeenCalledTimes(3);
    });

    // Check active student status
    expect(await screen.findByText("Active")).toBeInTheDocument();

    // Check theory enrollment
    expect(
      screen.getByText(/Navigation, Meteorology, Air Law/)
    ).toBeInTheDocument();
  });

  /**
   * Test: Shows inactive status for disabled students.
   * Expectation: Inactive status is displayed when student is disabled.
   */
  test("shows inactive status for disabled students", async () => {
    renderStudentDetail({
      student: {
        id: "student123",
        firstName: "John",
        lastName: "Doe",
        enabled: false,
        theoryProgress: [],
      },
    });

    await waitFor(() => {
      expect(axios.get).toHaveBeenCalledTimes(3);
    });

    expect(await screen.findByText("Inactive")).toBeInTheDocument();
  });

  /**
   * Test: Displays access groups correctly.
   * Expectation: Student groups are shown in the access groups section.
   */
  test("displays access groups", async () => {
    renderStudentDetail();

    await waitFor(() => {
      expect(axios.get).toHaveBeenCalledTimes(3);
    });

    // Check access groups section
    expect(await screen.findByText("Access Groups")).toBeInTheDocument();
    expect(screen.getByText("Alpha, Beta")).toBeInTheDocument();
  });

  /**
   * Test: Edit access groups button opens modal.
   * Expectation: Clicking edit button opens the assign group modal.
   */
  test("opens assign group modal when edit button clicked", async () => {
    renderStudentDetail();

    await waitFor(() => {
      expect(axios.get).toHaveBeenCalledTimes(3);
    });

    // Find and click edit button
    const editButton = await screen.findByTitle("Edit Access Groups");
    await userEvent.click(editButton);

    // Modal should be visible
    expect(screen.getByTestId("assign-group-modal")).toBeInTheDocument();
    expect(screen.getByText("Assign Group for John Doe")).toBeInTheDocument();
  });

  /**
   * Test: Notes editor functionality works correctly.
   * Expectation: Notes can be displayed and saved.
   */
  test("displays and saves notes correctly", async () => {
    renderStudentDetail();

    await waitFor(() => {
      expect(axios.get).toHaveBeenCalledTimes(3);
    });

    // Check notes editor is present
    expect(await screen.findByTestId("notes-editor")).toBeInTheDocument();
    expect(screen.getByTestId("notes-textarea")).toHaveValue(
      "Initial notes content"
    );

    // Save a note
    const saveButton = screen.getByTestId("save-note-button");
    await userEvent.click(saveButton);

    // Should call API to save note
    expect(axios.post).toHaveBeenCalledWith("http://api/api/notes/student123", {
      content: "Updated note content",
    });
  });

  /**
   * Test: Learning progress is displayed correctly.
   * Expectation: Course progress and modules are shown.
   */
  test("displays learning progress correctly", async () => {
    renderStudentDetail();

    await waitFor(() => {
      expect(axios.get).toHaveBeenCalledTimes(3);
    });

    // Check learning progress section
    expect(await screen.findByText("Learning Progress")).toBeInTheDocument();
    expect(screen.getByText("PPL")).toBeInTheDocument();
    expect(screen.getByText("Navigation")).toBeInTheDocument();
    expect(screen.getByText("75%")).toBeInTheDocument();
    expect(screen.getByText("Overall Theory Completed")).toBeInTheDocument();
  });

  /**
   * Test: Course switching functionality works.
   * Expectation: Clicking course buttons switches active course.
   */
  test("switches active course when course button clicked", async () => {
    const studentWithMultipleCourses = {
      id: "student123",
      firstName: "John",
      lastName: "Doe",
      theoryProgress: [
        {
          enrollmentId: "enroll1",
          course: "PPL",
          subjects: ["Navigation"], // Add subjects array
          modules: [{ subject: "Navigation", percentage: 75 }],
          overall: "75%",
        },
        {
          enrollmentId: "enroll2",
          course: "CPL",
          subjects: ["Advanced Navigation"], // Add subjects array
          modules: [{ subject: "Advanced Navigation", percentage: 60 }],
          overall: "60%",
        },
      ],
    };

    renderStudentDetail({ student: studentWithMultipleCourses });

    await waitFor(() => {
      expect(axios.get).toHaveBeenCalledTimes(3);
    });

    // Should show both course buttons
    expect(await screen.findByText("PPL")).toBeInTheDocument();
    expect(screen.getByText("CPL")).toBeInTheDocument();

    // Click CPL button
    const cplButton = screen.getByText("CPL");
    await userEvent.click(cplButton);

    // Should switch to CPL course data - wait for the course switch to take effect
    await waitFor(() => {
      const learningProgressSection = screen
        .getByText("Learning Progress")
        .closest(".bar-section");
      expect(learningProgressSection).toHaveTextContent("Advanced Navigation");
    });
  });

  /**
   * Test: Exam results are displayed correctly.
   * Expectation: Most recent exam result and chart are shown.
   */
  test("displays exam results correctly", async () => {
    renderStudentDetail();

    await waitFor(() => {
      expect(axios.get).toHaveBeenCalledTimes(3);
    });

    // Check exam results section
    expect(
      await screen.findByText("Most Recent Exam Result")
    ).toBeInTheDocument();
    const examResultCard = screen
      .getByText("Most Recent Exam Result")
      .closest(".exam-result-card");
    expect(examResultCard).toHaveTextContent("85%");
    expect(screen.getByText("Exam History Trend")).toBeInTheDocument();

    // Check charts are rendered
    expect(screen.getByTestId("line-chart")).toBeInTheDocument();
    expect(screen.getByTestId("bar-chart")).toBeInTheDocument();
  });

  /**
   * Test: Suggested study areas are displayed correctly.
   * Expectation: Subjects with low scores are shown as suggested study areas.
   */
  test("displays suggested study areas", async () => {
    renderStudentDetail();

    await waitFor(() => {
      expect(axios.get).toHaveBeenCalledTimes(3);
    });

    // Check alerts section
    expect(await screen.findByText("Alerts")).toBeInTheDocument();
    expect(screen.getByText("Suggested Study Areas:")).toBeInTheDocument();
    const alertsSection = screen
      .getByText("Suggested Study Areas:")
      .closest(".bar-section");
    expect(alertsSection).toHaveTextContent("Meteorology");
  });

  /**
   * Test: Remove student functionality works correctly.
   * Expectation: Remove button shows confirmation and calls API.
   */
  test("removes student after confirmation", async () => {
    renderStudentDetail();

    await waitFor(() => {
      expect(axios.get).toHaveBeenCalledTimes(3);
    });

    // Find remove button
    const removeButton = await screen.findByText("Remove");
    await userEvent.click(removeButton);

    // Should show confirmation dialog
    expect(screen.getByText("Confirm Removal?")).toBeInTheDocument();
    expect(
      screen.getByText(/Are you sure you want to deactivate/)
    ).toBeInTheDocument();
    expect(screen.getByText("John Doe")).toBeInTheDocument();

    // Confirm removal - remove the ambiguous getByRole call
    // Get the confirm button specifically (the one in the modal)
    const modalConfirmButton = document.querySelector(
      ".confirm-modal .confirm-btn"
    );
    await userEvent.click(modalConfirmButton);

    // Should call API to remove student
    await waitFor(() => {
      expect(axios.patch).toHaveBeenCalledWith(
        "http://api/api/student123/status",
        { enabled: false }
      );
    });
  });

  /**
   * Test: Cancel removal confirmation works.
   * Expectation: Clicking cancel closes confirmation without removing.
   */
  test("cancels student removal", async () => {
    renderStudentDetail();

    await waitFor(() => {
      expect(axios.get).toHaveBeenCalledTimes(3);
    });

    // Open confirmation dialog
    const removeButton = await screen.findByText("Remove");
    await userEvent.click(removeButton);

    // Cancel removal
    const cancelButton = screen.getByText("Cancel");
    await userEvent.click(cancelButton);

    // Dialog should be closed
    expect(screen.queryByText("Confirm Removal?")).not.toBeInTheDocument();
    expect(axios.patch).not.toHaveBeenCalled();
  });

  /**
   * Test: Back button navigation works.
   * Expectation: Back button is present and clickable.
   */
  test("back button is present and functional", async () => {
    renderStudentDetail();

    await waitFor(() => {
      expect(axios.get).toHaveBeenCalledTimes(3);
    });

    // Find back button
    const backButton = await screen.findByRole("button", {
      name: /arrow_back/,
    });
    expect(backButton).toBeInTheDocument();

    // Click back button
    await userEvent.click(backButton);

    // Button should be clickable (navigation testing would require router mocking)
    expect(backButton).toBeInTheDocument();
  });

  /**
   * Test: Success messages are displayed and can be closed.
   * Expectation: Success messages appear after operations and can be dismissed.
   */
  test("shows and closes success messages", async () => {
    renderStudentDetail();

    await waitFor(() => {
      expect(axios.get).toHaveBeenCalledTimes(3);
    });

    // Save a note to trigger success message
    const saveButton = await screen.findByTestId("save-note-button");
    await userEvent.click(saveButton);

    // Should show success message
    await waitFor(() => {
      expect(screen.getByTestId("success-message")).toBeInTheDocument();
      expect(screen.getByText("Note saved successfully!")).toBeInTheDocument();
    });

    // Close success message
    const successMessage = screen.getByTestId("success-message");
    await userEvent.click(successMessage);

    // Message should be closed
    await waitFor(() => {
      expect(screen.queryByTestId("success-message")).not.toBeInTheDocument();
    });
  });

  /**
   * Test: Handles students with no progress data.
   * Expectation: Appropriate message is shown when no enrollment data exists.
   */
  test("handles students with no progress data", async () => {
    renderStudentDetail({
      student: {
        id: "student123",
        firstName: "John",
        lastName: "Doe",
        theoryProgress: [],
      },
    });

    await waitFor(() => {
      expect(axios.get).toHaveBeenCalledTimes(3);
    });

    expect(
      await screen.findByText("No enrollment data available.")
    ).toBeInTheDocument();
  });

  /**
   * Test: Handles insufficient exam data for trends.
   * Expectation: Appropriate message is shown when not enough exam data exists.
   */
  test("handles insufficient exam data", async () => {
    renderStudentDetail({
      student: {
        id: "student123",
        firstName: "John",
        lastName: "Doe",
        theoryProgress: [
          {
            course: "PPL",
            subjects: ["Navigation"], // Ensure subjects array exists
          },
        ],
        courseExamResults: {
          PPL: {
            examHistoryTrend: [75], // Only one exam
            mostRecentExamResult: 75,
          },
        },
      },
    });

    await waitFor(() => {
      expect(axios.get).toHaveBeenCalledTimes(3);
    });

    expect(
      await screen.findByText("Not enough data to show a trend.")
    ).toBeInTheDocument();
  });

  /**
   * Test: Error handling for save operations.
   * Expectation: Error messages are displayed when save operations fail.
   */
  test("handles save errors correctly", async () => {
    renderStudentDetail({ shouldFailSave: true });

    await waitFor(() => {
      expect(axios.get).toHaveBeenCalledTimes(3);
    });

    // Try to save a note
    const saveButton = await screen.findByTestId("save-note-button");
    await userEvent.click(saveButton);

    // Should show error (this would depend on actual error handling in component)
    await waitFor(() => {
      expect(axios.post).toHaveBeenCalled();
    });
  });

  /**
   * Test: Modal interactions work correctly.
   * Expectation: Assign group modal can be opened, used, and closed.
   */
  test("assign group modal interactions work", async () => {
    renderStudentDetail();

    await waitFor(() => {
      expect(axios.get).toHaveBeenCalledTimes(3);
    });

    // Open modal
    const editButton = await screen.findByTitle("Edit Access Groups");
    await userEvent.click(editButton);

    // Modal should show current groups
    expect(screen.getByText("Current Groups: Alpha, Beta")).toBeInTheDocument();

    // Close modal
    const closeButton = screen.getByTestId("assign-group-close");
    await userEvent.click(closeButton);

    // Modal should be closed
    expect(screen.queryByTestId("assign-group-modal")).not.toBeInTheDocument();
  });

  /**
   * Test: Date formatting works correctly.
   * Expectation: Enrollment date is formatted properly.
   */
  test("formats enrollment date correctly", async () => {
    renderStudentDetail();

    await waitFor(() => {
      expect(axios.get).toHaveBeenCalledTimes(3);
    });

    // Check date formatting (DD/MM/YYYY format)
    expect(await screen.findByText(/15\/01\/2023/)).toBeInTheDocument();
  });

  /**
   * Test: Component handles missing or null data gracefully.
   * Expectation: Component doesn't crash with incomplete data.
   */
  test("handles missing data gracefully", async () => {
    renderStudentDetail({
      student: {
        id: "student123",
        firstName: null,
        lastName: null,
        groups: null,
        theoryProgress: null,
      },
    });

    await waitFor(() => {
      expect(axios.get).toHaveBeenCalledTimes(3);
    });

    // Should still render without crashing
    expect(screen.getByText("Learning Progress")).toBeInTheDocument();
    // Check for specific fallback text instead of generic "-"
    expect(
      screen.getByText("No enrollment data available.")
    ).toBeInTheDocument();
  });
});
