import React from "react";
import {
  render,
  screen,
  fireEvent,
  waitFor,
  act,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import axios from "axios";
import MainDashboard from "../pages/mainDashboard";

let latestAddStudentProps; // Variable to capture props passed to the mocked AddStudent component

jest.mock("axios"); // Mock the axios library to control all API responses

// Mock the AddStudent modal component to control visibility and capture callbacks (onClose, onSaved)
jest.mock("../components/addStudent", () => (props) => {
  latestAddStudentProps = props; // Capture props for testing modal behavior
  if (!props.visible) return null; // Render nothing if modal is not visible
  return (
    <div data-testid="add-student-modal">
      <button onClick={props.onClose}>Close Modal</button>
      <button onClick={props.onSaved}>Save Student</button>
    </div>
  );
});

const mockNavigate = jest.fn(); // Create a spy function for navigation
// Mock the useNavigate hook from react-router-dom to prevent real navigation
jest.mock("react-router-dom", () => ({
  useNavigate: () => mockNavigate,
}));

// Helper function to create a standardized student object for API mocks
const buildStudent = (overrides = {}) => ({
  _id: overrides._id || "student-1",
  firstName: "alex",
  lastName: "doe",
  mostRecentEnrollment: "RPL",
  groups: "Group A",
  overallTheoryCompleted: "75%",
  weakestArea: "Nav",
  examReadiness: "High",
  mostRecentExamResults: "82%",
  mostRecentEnrollmentDate: "2024-01-02T00:00:00.000Z",
  createdAt: "2024-01-03T00:00:00.000Z",
  ...overrides,
});

// Helper function to create a standardized course object for API mocks
const buildCourse = (overrides = {}) => {
  const base = { _id: "course-1", id: undefined, title: "Course Alpha" };
  const merged = { ...base, ...overrides };
  return {
    _id: merged._id,
    id: merged.id !== undefined ? merged.id : merged._id,
    title: merged.title,
  };
};

// Configures mock axios responses for successful initial student and course fetches, and optional refresh logic
const mockSuccessfulFetches = (
  additionalStudents = [],
  extraCourses = [],
  refreshedStudents,
  refreshError
) => {
  // Define the base list of students for the first API call
  const students = [
    buildStudent({
      _id: "student-rpl",
      firstName: "rpl",
      lastName: "pilot",
      mostRecentEnrollment: "RPL",
      createdAt: "2024-01-05T00:00:00.000Z",
      mostRecentEnrollmentDate: "2024-01-06T00:00:00.000Z",
    }),
    buildStudent({
      _id: "student-cpl",
      firstName: "cpl",
      lastName: "trainee",
      mostRecentEnrollment: "CPL",
      createdAt: "2024-01-05T00:00:00.000Z",
      mostRecentEnrollmentDate: "2024-01-04T00:00:00.000Z",
      examReadiness: "Moderate",
    }),
    ...additionalStudents.map((student) => buildStudent(student)),
  ];

  // Define the base list of courses
  const courses = [
    buildCourse({ _id: "course-a", id: "course-a", title: "Course Alpha" }),
    buildCourse({ _id: "course-b", id: "course-b", title: "Course Beta" }),
    ...extraCourses.map((course) => buildCourse(course)),
  ];

  let studentFetchCount = 0; // Counter to differentiate initial load from post-save refresh

  axios.get.mockImplementation((url) => {
    if (url.includes("/api/students")) {
      studentFetchCount += 1; // Increment for subsequent calls
      if (studentFetchCount > 1) { // Logic for the refresh call
        if (refreshError) {
          return Promise.reject(refreshError); // Simulate refresh failure
        }
        if (refreshedStudents) {
          return Promise.resolve({ data: { students: refreshedStudents } }); // Simulate successful refresh
        }
      }
      return Promise.resolve({ data: { students } }); // Initial successful student fetch
    }
    if (url.includes("/api/course/basic")) {
      return Promise.resolve({
        data: courses,
      }); // Successful course fetch
    }
    return Promise.resolve({ data: [] }); // Default for other API calls
  });
};

describe("MainDashboard", () => {
  beforeEach(() => {
    jest.clearAllMocks(); // Clears all mock history (e.g., axios calls, fireEvent)
    mockNavigate.mockReset(); // Ensures mockNavigate call history is clean
    latestAddStudentProps = null; // Reset captured modal props
  });

  afterEach(() => {
    axios.get.mockReset(); // Resets axios mock implementations after each test
  });

  // Test case for successful data fetching, rendering, navigation, and course slider functionality
  it("renders fetched students and courses", async () => {
    mockSuccessfulFetches(); // Setup initial mock data

    render(<MainDashboard />);

    // Wait for student count to update, confirming data load
    await waitFor(() =>
      expect(
        screen.getByText("Total Enrolled Students").nextSibling.textContent
      ).toBe("2")
    );

    // Assert that fetched course buttons are rendered
    expect(
      await screen.findByRole("button", { name: /Course Alpha/i })
    ).toBeInTheDocument();
    expect(
      await screen.findByRole("button", { name: /Course Beta/i })
    ).toBeInTheDocument();

    const slider = document.querySelector(".course-slider");
    // Mock slider ref properties to simulate a scrollable container
    Object.defineProperty(slider, "scrollWidth", {
      value: 500,
      configurable: true,
    });
    Object.defineProperty(slider, "clientWidth", {
      value: 100,
      configurable: true,
    });
    slider.scrollBy = jest.fn(); // Spy on the scrollBy function for course navigation

    await act(async () => {
      window.dispatchEvent(new Event("resize")); // Trigger resize to update navigation button state
    });

    const rightNav = await screen.findByLabelText("Scroll courses right");
    const leftNav = screen.getByLabelText("Scroll courses left");

    // Assert that navigation buttons are enabled due to scrollable content
    await waitFor(() => {
      expect(rightNav).not.toBeDisabled();
      expect(leftNav).not.toBeDisabled();
    });

    userEvent.click(rightNav); // Click right navigation
    userEvent.click(leftNav); // Click left navigation
    expect(slider.scrollBy).toHaveBeenCalledTimes(2); // Assert scroll logic was executed

    mockNavigate.mockClear(); // Clear navigation history
    // Test navigation when clicking a course button
    userEvent.click(await screen.findByRole("button", { name: /Course Alpha/i }));
    expect(mockNavigate).toHaveBeenCalledWith("/edit-course?id=course-a");

    mockNavigate.mockClear(); // Clear navigation history
    // Test navigation when clicking a student name
    userEvent.click(screen.getByText("Rpl Pilot"));
    expect(mockNavigate).toHaveBeenCalledWith("/students/student-rpl");
  });

  // Test case for ensuring course navigation controls are disabled when the slider ref is null
  it("keeps course navigation disabled when the slider ref is missing", async () => {
    const refStub = { current: null }; // Create a stub for a null ref
    // Spy and mock React's useRef hook to return the null ref stub
    const useRefSpy = jest
      .spyOn(React, "useRef")
      .mockReturnValue(refStub);
    // Setup requestAnimationFrame mocks to avoid errors in environment
    const hadNativeRaf = typeof window.requestAnimationFrame === "function";
    if (!hadNativeRaf) {
      window.requestAnimationFrame = (cb) => {
        cb();
        return 0;
      };
    }
    const rafSpy = jest
      .spyOn(window, "requestAnimationFrame")
      .mockImplementation((cb) => {
        cb();
        return 0;
      });
    const hadNativeCancelRaf = typeof window.cancelAnimationFrame === "function";
    if (!hadNativeCancelRaf) {
      window.cancelAnimationFrame = () => {};
    }
    const cancelRafSpy = jest
      .spyOn(window, "cancelAnimationFrame")
      .mockImplementation(() => {});

    mockSuccessfulFetches(); // Setup data
    render(<MainDashboard />);

    // Wait for students to load to confirm component is stable
    await waitFor(() =>
      expect(screen.getByText(/Rpl Pilot/i)).toBeInTheDocument()
    );

    act(() => {
      window.dispatchEvent(new Event("resize")); // Trigger resize which checks the ref
    });

    const navButtons = screen.getAllByLabelText(/Scroll courses/i);
    // Assert both navigation buttons remain disabled because the ref is null
    expect(navButtons[0]).toBeDisabled();
    expect(navButtons[1]).toBeDisabled();

    // Restore all mocked functions and implementations to avoid side effects
    useRefSpy.mockRestore();
    rafSpy.mockRestore();
    cancelRafSpy.mockRestore();
    if (!hadNativeRaf) {
      delete window.requestAnimationFrame;
    }
    if (!hadNativeCancelRaf) {
      delete window.cancelAnimationFrame;
    }
  });

  // Test case for student filtering by enrollment type and search input
  it("filters and searches students", async () => {
    mockSuccessfulFetches([
      // Add a third student for filtering tests
      {
        _id: "student-ppl",
        firstName: "ppl",
        lastName: "cadet",
        mostRecentEnrollment: "PPL",
        createdAt: "2024-01-06T00:00:00.000Z",
        examReadiness: "Low",
      },
    ]);

    render(<MainDashboard />);

    // Wait for the third student to load
    await waitFor(() =>
      expect(screen.getByText(/Ppl Cadet/i)).toBeInTheDocument()
    );

    // Click the CPL enrollment filter button
    userEvent.click(screen.getAllByText("CPL")[0]);
    expect(screen.getByText("Cpl Trainee")).toBeInTheDocument(); // CPL student should be visible
    expect(screen.queryByText("Ppl Cadet")).not.toBeInTheDocument(); // PPL student should be filtered out

    // Click the CPL filter again to clear the filter
    userEvent.click(screen.getAllByText("CPL")[0]);
    await waitFor(() =>
      expect(screen.getByText(/Rpl Pilot/i)).toBeInTheDocument()
    ); // All students should be visible again

    // Assert that the 'Moderate' readiness cell has the correct warning class
    const readinessCell = screen.getByText("Moderate").closest("td");
    expect(readinessCell).toHaveClass("text-yellow-600");

    // Input text into the search bar
    fireEvent.change(screen.getByPlaceholderText("Student Search"), {
      target: { value: "rpl" },
    });

    // Assert only the student matching the search term is visible
    await waitFor(() =>
      expect(screen.getByText("Rpl Pilot")).toBeInTheDocument()
    );
    expect(screen.queryByText("Cpl Trainee")).not.toBeInTheDocument();
  });

  // Test case for handling students with missing or invalid data, ensuring safe defaults are applied
  it("maps students with missing data to safe defaults", async () => {
    const incompleteStudent = {
      userId: "user-42",
      _id: null,
      firstName: "",
      lastName: "",
      mostRecentEnrollment: "",
      groups: undefined,
      overallTheoryCompleted: undefined,
      weakestArea: undefined,
      examReadiness: undefined,
      mostRecentExamResults: undefined,
      mostRecentEnrollmentDate: "not-a-date",
      createdAt: "still-not-a-date",
    };

    // Mock API to return only the incomplete student record
    axios.get.mockImplementation((url) => {
      if (url.includes("/api/students")) {
        return Promise.resolve({
          data: { students: [incompleteStudent] },
        });
      }
      if (url.includes("/api/course/basic")) {
        return Promise.resolve({ data: [] });
      }
      return Promise.resolve({ data: [] });
    });

    render(<MainDashboard />);

    // Wait for the student row to render, expecting 'Unknown' name fallback
    const unknownCell = await screen.findByText("Unknown");
    const row = unknownCell.closest("tr");
    expect(row).toBeTruthy();
    const rowUtils = within(row); // Use within() to scope assertions to the row

    // Assert fallback values are rendered in the student table
    expect(
      screen.getByText("Total Enrolled Students").nextSibling.textContent
    ).toBe("1");
    expect(rowUtils.getByText("PPL")).toBeInTheDocument();
    expect(rowUtils.getByText("0%")).toBeInTheDocument();
    expect(rowUtils.getAllByText("-")).toHaveLength(3); // Assert placeholders for missing data

    // Assert empty state for courses
    expect(
      screen.getByText("No courses available.")
    ).toBeInTheDocument();

    mockNavigate.mockClear(); // Clear navigation history
    // Test navigation uses the fallback userId when _id is null
    userEvent.click(unknownCell);
    expect(mockNavigate).toHaveBeenCalledWith("/students/user-42");
  });

  // Test case covering multiple navigation paths and ensuring course button without an ID is ignored
  it("navigates to student dashboard via the shortcut button", async () => {
    // Mock data including a student and a course with no ID (for the negative test)
    mockSuccessfulFetches(
      [
        {
          _id: "student-3",
          firstName: "alex",
          lastName: "lee",
          mostRecentEnrollment: "RPL",
          createdAt: "2024-01-06T00:00:00.000Z",
          examReadiness: "High",
        },
        {
          _id: "student-4",
          firstName: "jamie",
          lastName: "kim",
          mostRecentEnrollment: "RPL",
          createdAt: "2024-01-07T00:00:00.000Z",
          examReadiness: "Unknown",
        },
      ],
      [{ _id: undefined, id: undefined, title: "Course With No Id" }]
    );

    const originalError = console.error; // Save original console.error
    // Mock console.error to silence expected React key warnings
    console.error = (...args) => {
      if (
        typeof args[0] === "string" &&
        args[0].includes("unique \"key\" prop")
      ) {
        return;
      }
      originalError(...args);
    };

    render(<MainDashboard />);

    // Wait for a student to load
    await waitFor(() =>
      expect(screen.getByText(/Jamie Kim/i)).toBeInTheDocument()
    );

    // Test navigation using the 'Student Dashboard' shortcut button
    const button = await screen.findByRole("button", {
      name: /Student Dashboard/i,
    });

    userEvent.click(button);
    expect(mockNavigate).toHaveBeenCalledWith("/students");
    mockNavigate.mockClear();

    // Test navigation by clicking a standard course button
    userEvent.click(await screen.findByRole("button", { name: /Course Alpha/i }));
    expect(mockNavigate).toHaveBeenCalledWith("/edit-course?id=course-a");
    mockNavigate.mockClear();

    // Test navigation by clicking a student name
    userEvent.click(screen.getByText("Rpl Pilot"));
    expect(mockNavigate).toHaveBeenCalledWith("/students/student-rpl");
    mockNavigate.mockClear();

    // Test clicking a course button that is missing an ID (should NOT navigate)
    userEvent.click(screen.getByText((content) => content.includes("Course With No Id")));
    expect(mockNavigate).not.toHaveBeenCalled();
    mockNavigate.mockClear();

    console.error = originalError; // Restore original console.error
  });

  // Test case ensuring canceled fetch requests are handled silently without error messages
  it("ignores canceled student fetch errors without showing alerts", async () => {
    const cancelError = new Error("request canceled"); // Create a mock cancellation error object
    cancelError.name = "CanceledError"; // Set the specific property the component checks

    // Mock the API to immediately reject with the cancellation error
    axios.get.mockImplementation((url) => {
      if (url.includes("/api/students")) {
        return Promise.reject(cancelError);
      }
      if (url.includes("/api/course/basic")) {
        return Promise.resolve({ data: [] });
      }
      return Promise.resolve({ data: [] });
    });

    // Spy on console.error to ensure no unexpected errors are logged
    const errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});

    render(<MainDashboard />);

    // Wait for the empty state message to confirm rendering without error
    await waitFor(() =>
      expect(screen.getByText("No students found.")).toBeInTheDocument()
    );
    // Assert the friendly API failure message is NOT shown
    expect(
      screen.queryByText(
        "Failed to load students. Please check the API endpoint."
      )
    ).not.toBeInTheDocument();
    expect(errorSpy).not.toHaveBeenCalled(); // Assert no error was logged

    errorSpy.mockRestore();
  });

  // Test case for displaying user-friendly error messages when API calls fail unexpectedly
  it("shows friendly messages when APIs fail", async () => {
    const error = new Error("Network down");
    axios.get.mockImplementation(() => Promise.reject(error)); // Mock all API calls to fail

    render(<MainDashboard />);

    // Assert the friendly student failure message is shown
    await waitFor(() =>
      expect(
        screen.getByText(
          "Failed to load students. Please check the API endpoint."
        )
      ).toBeInTheDocument()
    );
    // Assert the friendly course failure message is shown
    expect(
      await screen.findByText("Failed to load courses.")
    ).toBeInTheDocument();
  });

  // Test case for displaying initial loading states and transitioning to empty states
  it("displays loading and empty states correctly", async () => {
    let resolveStudents; // Promise resolver for students
    let resolveCourses; // Promise resolver for courses

    // Mock API calls to return promises that can be controlled manually
    axios.get.mockImplementation((url) => {
      if (url.includes("/api/students")) {
        return new Promise((resolve) => {
          resolveStudents = resolve;
        });
      }
      if (url.includes("/api/course/basic")) {
        return new Promise((resolve) => {
          resolveCourses = resolve;
        });
      }
      return Promise.resolve({ data: [] });
    });

    render(<MainDashboard />);

    // Assert initial loading states are visible
    expect(screen.getByText("Loading students...")).toBeInTheDocument();
    expect(screen.getByText("Loading courses…")).toBeInTheDocument();

    // Resolve promises with empty data
    resolveStudents({ data: { students: [] } });
    resolveCourses({ data: [] });

    // Assert transition to empty data states
    expect(
      await screen.findByText("No students found.")
    ).toBeInTheDocument();
    expect(
      screen.getByText("No courses available.")
    ).toBeInTheDocument();
  });

  // Test case for the 'Add Student' flow, including modal callbacks and data refresh
  it("refreshes students after the add student flow succeeds", async () => {
    const refreshed = [
      // Define the new student list that should appear after refresh
      buildStudent({
        _id: "student-new",
        firstName: "new",
        lastName: "student",
        createdAt: "2024-01-08T00:00:00.000Z",
      }),
    ];

    // Setup initial fetch (original students) and set up the second fetch (refresh) to return the 'refreshed' list
    mockSuccessfulFetches([], [], refreshed);

    render(<MainDashboard />);

    // Wait for initial students to load
    await waitFor(() =>
      expect(screen.getByText(/Rpl Pilot/i)).toBeInTheDocument()
    );

    expect(latestAddStudentProps).toBeTruthy(); // Ensure the mock component captured its props

    // Simulate modal closing (not part of the success flow, but for testing the prop)
    act(() => {
      latestAddStudentProps.onClose();
    });

    // Simulate successful student addition, triggering data refresh
    await act(async () => {
      await latestAddStudentProps.onSaved();
    });

    // Wait for the new, refreshed student list to render
    await waitFor(() =>
      expect(screen.getByText(/New Student/i)).toBeInTheDocument()
    );
    // Assert the success notification is displayed
    expect(
      screen.getByText("Student successfully added.")
    ).toBeInTheDocument();

    // Click the close button on the notification
    userEvent.click(screen.getByRole("button", { name: /Close/i }));
    // Assert the notification is dismissed
    expect(
      screen.queryByText("Student successfully added.")
    ).not.toBeInTheDocument();
  });

  // Test case for handling errors during the post-save data refresh
  it("logs an error when the add student refresh fails", async () => {
    const refreshError = new Error("refresh failed"); // Define the error for refresh failure
    // Setup initial success, but ensure the refresh fetch fails
    mockSuccessfulFetches([], [], undefined, refreshError);

    render(<MainDashboard />);

    // Wait for initial students to load
    await waitFor(() =>
      expect(screen.getByText(/Rpl Pilot/i)).toBeInTheDocument()
    );

    // Spy on console.error to capture the logged error
    const errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});

    // Simulate successful student addition, triggering the failed refresh
    await act(async () => {
      await latestAddStudentProps.onSaved();
    });

    // Assert that the refresh error was logged to the console
    expect(errorSpy).toHaveBeenCalledWith(refreshError);
    // Crucially, assert the user still sees the positive 'Student added' notification, despite the background refresh failure
    expect(
      screen.getByText("Student successfully added.")
    ).toBeInTheDocument();

    errorSpy.mockRestore(); // Restore console.error
  });
});