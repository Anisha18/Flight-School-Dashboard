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

let latestAddStudentProps;

jest.mock("axios");

jest.mock("../components/addStudent", () => (props) => {
  latestAddStudentProps = props;
  if (!props.visible) return null;
  return (
    <div data-testid="add-student-modal">
      <button onClick={props.onClose}>Close Modal</button>
      <button onClick={props.onSaved}>Save Student</button>
    </div>
  );
});

const mockNavigate = jest.fn();
jest.mock("react-router-dom", () => ({
  useNavigate: () => mockNavigate,
}));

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

const buildCourse = (overrides = {}) => {
  const base = { _id: "course-1", id: undefined, title: "Course Alpha" };
  const merged = { ...base, ...overrides };
  return {
    _id: merged._id,
    id: merged.id !== undefined ? merged.id : merged._id,
    title: merged.title,
  };
};

const mockSuccessfulFetches = (
  additionalStudents = [],
  extraCourses = [],
  refreshedStudents,
  refreshError
) => {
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

  const courses = [
    buildCourse({ _id: "course-a", id: "course-a", title: "Course Alpha" }),
    buildCourse({ _id: "course-b", id: "course-b", title: "Course Beta" }),
    ...extraCourses.map((course) => buildCourse(course)),
  ];

  let studentFetchCount = 0;

  axios.get.mockImplementation((url) => {
    if (url.includes("/api/students")) {
      studentFetchCount += 1;
      if (studentFetchCount > 1) {
        if (refreshError) {
          return Promise.reject(refreshError);
        }
        if (refreshedStudents) {
          return Promise.resolve({ data: { students: refreshedStudents } });
        }
      }
      return Promise.resolve({ data: { students } });
    }
    if (url.includes("/api/course/basic")) {
      return Promise.resolve({
        data: courses,
      });
    }
    return Promise.resolve({ data: [] });
  });
};

describe("MainDashboard", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockNavigate.mockReset();
    latestAddStudentProps = null;
  });

  afterEach(() => {
    axios.get.mockReset();
  });

  it("renders fetched students and courses", async () => {
    mockSuccessfulFetches();

    render(<MainDashboard />);

    await waitFor(() =>
      expect(
        screen.getByText("Total Enrolled Students").nextSibling.textContent
      ).toBe("2")
    );

    expect(
      await screen.findByRole("button", { name: /Course Alpha/i })
    ).toBeInTheDocument();
    expect(
      await screen.findByRole("button", { name: /Course Beta/i })
    ).toBeInTheDocument();

    const slider = document.querySelector(".course-slider");
    Object.defineProperty(slider, "scrollWidth", {
      value: 500,
      configurable: true,
    });
    Object.defineProperty(slider, "clientWidth", {
      value: 100,
      configurable: true,
    });
    slider.scrollBy = jest.fn();

    await act(async () => {
      window.dispatchEvent(new Event("resize"));
    });

    const rightNav = await screen.findByLabelText("Scroll courses right");
    const leftNav = screen.getByLabelText("Scroll courses left");

    await waitFor(() => {
      expect(rightNav).not.toBeDisabled();
      expect(leftNav).not.toBeDisabled();
    });

    userEvent.click(rightNav);
    userEvent.click(leftNav);
    expect(slider.scrollBy).toHaveBeenCalledTimes(2);

    mockNavigate.mockClear();
    userEvent.click(await screen.findByRole("button", { name: /Course Alpha/i }));
    expect(mockNavigate).toHaveBeenCalledWith("/edit-course?id=course-a");

    mockNavigate.mockClear();
    userEvent.click(screen.getByText("Rpl Pilot"));
    expect(mockNavigate).toHaveBeenCalledWith("/students/student-rpl");
  });

  it("keeps course navigation disabled when the slider ref is missing", async () => {
    const refStub = { current: null };
    const useRefSpy = jest
      .spyOn(React, "useRef")
      .mockReturnValue(refStub);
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

    mockSuccessfulFetches();
    render(<MainDashboard />);

    await waitFor(() =>
      expect(screen.getByText(/Rpl Pilot/i)).toBeInTheDocument()
    );

    act(() => {
      window.dispatchEvent(new Event("resize"));
    });

    const navButtons = screen.getAllByLabelText(/Scroll courses/i);
    expect(navButtons[0]).toBeDisabled();
    expect(navButtons[1]).toBeDisabled();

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

  it("filters and searches students", async () => {
    mockSuccessfulFetches([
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

    await waitFor(() =>
      expect(screen.getByText(/Ppl Cadet/i)).toBeInTheDocument()
    );

    userEvent.click(screen.getAllByText("CPL")[0]);
    expect(screen.getByText("Cpl Trainee")).toBeInTheDocument();
    expect(screen.queryByText("Ppl Cadet")).not.toBeInTheDocument();

    userEvent.click(screen.getAllByText("CPL")[0]);
    await waitFor(() =>
      expect(screen.getByText(/Rpl Pilot/i)).toBeInTheDocument()
    );

    const readinessCell = screen.getByText("Moderate").closest("td");
    expect(readinessCell).toHaveClass("text-yellow-600");

    fireEvent.change(screen.getByPlaceholderText("Student Search"), {
      target: { value: "rpl" },
    });

    await waitFor(() =>
      expect(screen.getByText("Rpl Pilot")).toBeInTheDocument()
    );
    expect(screen.queryByText("Cpl Trainee")).not.toBeInTheDocument();
  });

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

    const unknownCell = await screen.findByText("Unknown");
    const row = unknownCell.closest("tr");
    expect(row).toBeTruthy();
    const rowUtils = within(row);

    expect(
      screen.getByText("Total Enrolled Students").nextSibling.textContent
    ).toBe("1");
    expect(rowUtils.getByText("PPL")).toBeInTheDocument();
    expect(rowUtils.getByText("0%")).toBeInTheDocument();
    expect(rowUtils.getAllByText("-")).toHaveLength(3);

    expect(
      screen.getByText("No courses available.")
    ).toBeInTheDocument();

    mockNavigate.mockClear();
    userEvent.click(unknownCell);
    expect(mockNavigate).toHaveBeenCalledWith("/students/user-42");
  });

  it("navigates to student dashboard via the shortcut button", async () => {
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

    const originalError = console.error;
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

    await waitFor(() =>
      expect(screen.getByText(/Jamie Kim/i)).toBeInTheDocument()
    );

    const button = await screen.findByRole("button", {
      name: /Student Dashboard/i,
    });

    userEvent.click(button);
    expect(mockNavigate).toHaveBeenCalledWith("/students");
    mockNavigate.mockClear();

    userEvent.click(await screen.findByRole("button", { name: /Course Alpha/i }));
    expect(mockNavigate).toHaveBeenCalledWith("/edit-course?id=course-a");
    mockNavigate.mockClear();

    userEvent.click(screen.getByText("Rpl Pilot"));
    expect(mockNavigate).toHaveBeenCalledWith("/students/student-rpl");
    mockNavigate.mockClear();

    userEvent.click(screen.getByText((content) => content.includes("Course With No Id")));
    expect(mockNavigate).not.toHaveBeenCalled();
    mockNavigate.mockClear();

    console.error = originalError;
  });

  it("ignores canceled student fetch errors without showing alerts", async () => {
    const cancelError = new Error("request canceled");
    cancelError.name = "CanceledError";

    axios.get.mockImplementation((url) => {
      if (url.includes("/api/students")) {
        return Promise.reject(cancelError);
      }
      if (url.includes("/api/course/basic")) {
        return Promise.resolve({ data: [] });
      }
      return Promise.resolve({ data: [] });
    });

    const errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});

    render(<MainDashboard />);

    await waitFor(() =>
      expect(screen.getByText("No students found.")).toBeInTheDocument()
    );
    expect(
      screen.queryByText(
        "Failed to load students. Please check the API endpoint."
      )
    ).not.toBeInTheDocument();
    expect(errorSpy).not.toHaveBeenCalled();

    errorSpy.mockRestore();
  });

  it("shows friendly messages when APIs fail", async () => {
    const error = new Error("Network down");
    axios.get.mockImplementation(() => Promise.reject(error));

    render(<MainDashboard />);

    await waitFor(() =>
      expect(
        screen.getByText(
          "Failed to load students. Please check the API endpoint."
        )
      ).toBeInTheDocument()
    );
    expect(
      await screen.findByText("Failed to load courses.")
    ).toBeInTheDocument();
  });

  it("displays loading and empty states correctly", async () => {
    let resolveStudents;
    let resolveCourses;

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

    expect(screen.getByText("Loading students...")).toBeInTheDocument();
    expect(screen.getByText("Loading courses…")).toBeInTheDocument();

    resolveStudents({ data: { students: [] } });
    resolveCourses({ data: [] });

    expect(
      await screen.findByText("No students found.")
    ).toBeInTheDocument();
    expect(
      screen.getByText("No courses available.")
    ).toBeInTheDocument();
  });

  it("refreshes students after the add student flow succeeds", async () => {
    const refreshed = [
      buildStudent({
        _id: "student-new",
        firstName: "new",
        lastName: "student",
        createdAt: "2024-01-08T00:00:00.000Z",
      }),
    ];

    mockSuccessfulFetches([], [], refreshed);

    render(<MainDashboard />);

    await waitFor(() =>
      expect(screen.getByText(/Rpl Pilot/i)).toBeInTheDocument()
    );

    expect(latestAddStudentProps).toBeTruthy();

    act(() => {
      latestAddStudentProps.onClose();
    });

    await act(async () => {
      await latestAddStudentProps.onSaved();
    });

    await waitFor(() =>
      expect(screen.getByText(/New Student/i)).toBeInTheDocument()
    );
    expect(
      screen.getByText("Student successfully added.")
    ).toBeInTheDocument();

    userEvent.click(screen.getByRole("button", { name: /Close/i }));
    expect(
      screen.queryByText("Student successfully added.")
    ).not.toBeInTheDocument();
  });

  it("logs an error when the add student refresh fails", async () => {
    const refreshError = new Error("refresh failed");
    mockSuccessfulFetches([], [], undefined, refreshError);

    render(<MainDashboard />);

    await waitFor(() =>
      expect(screen.getByText(/Rpl Pilot/i)).toBeInTheDocument()
    );

    const errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});

    await act(async () => {
      await latestAddStudentProps.onSaved();
    });

    expect(errorSpy).toHaveBeenCalledWith(refreshError);
    expect(
      screen.getByText("Student successfully added.")
    ).toBeInTheDocument();

    errorSpy.mockRestore();
  });
});
