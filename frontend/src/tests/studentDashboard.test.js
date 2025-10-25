import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import axios from "axios";
import StudentDashboard from "../pages/studentDashboard";

// Ensure React is available globally
if (typeof global.React === "undefined") {
  global.React = React;
}

jest.mock("axios");
jest.mock("../components/studentListTable", () => {
  return function MockStudentListTable({ students, loading, error }) {
    if (loading) return <div>Loading students...</div>;
    if (error) return <div>Error: {error}</div>;
    return <div data-testid="student-list">{students.length} students</div>;
  };
});

jest.mock("../components/studentToolBar", () => {
  return function MockStudentToolBar({
    onAddStudent,
    onAllocateStudent,
    totalStudents,
  }) {
    return (
      <div data-testid="student-toolbar">
        <span>Total: {totalStudents}</span>
        <button onClick={onAddStudent}>Add Student</button>
        <button onClick={onAllocateStudent}>Allocate Student</button>
      </div>
    );
  };
});

jest.mock("../components/addStudent", () => {
  return function MockAddStudent({ visible, onClose, onSaved }) {
    if (!visible) return null;
    return (
      <div data-testid="add-student-modal">
        <button onClick={onClose}>Close</button>
        <button onClick={onSaved}>Save Student</button>
      </div>
    );
  };
});

const mockNavigate = jest.fn();
jest.mock("react-router-dom", () => ({
  useNavigate: () => mockNavigate,
}));

const renderStudentDashboard = () => {
  return render(<StudentDashboard />);
};

describe("StudentDashboard", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    process.env.REACT_APP_API_BASE = "http://localhost:3001";
  });

  it("loads and displays students", async () => {
    const mockStudents = [
      {
        _id: "1",
        firstName: "John",
        lastName: "Doe",
        mostRecentEnrollment: "PPL",
      },
      {
        _id: "2",
        firstName: "Jane",
        lastName: "Smith",
        mostRecentEnrollment: "CPL",
      },
    ];

    axios.get.mockResolvedValue({ data: { students: mockStudents } });

    renderStudentDashboard();

    await waitFor(() => {
      expect(screen.getByText("2 students")).toBeInTheDocument();
    });
  });

  it("shows loading state initially", () => {
    axios.get.mockImplementation(() => new Promise(() => {}));
    renderStudentDashboard();
    expect(screen.getByText("Loading students...")).toBeInTheDocument();
  });

  it("handles API error", async () => {
    axios.get.mockRejectedValue(new Error("API Error"));

    renderStudentDashboard();

    await waitFor(() => {
      expect(screen.getByText(/Failed to load students/)).toBeInTheDocument();
    });
  });

  it("opens add student modal", async () => {
    axios.get.mockResolvedValue({ data: { students: [] } });
    renderStudentDashboard();

    await waitFor(() => {
      expect(screen.getByTestId("student-toolbar")).toBeInTheDocument();
    });

    const addButton = screen.getByText("Add Student");
    await userEvent.click(addButton);

    expect(screen.getByTestId("add-student-modal")).toBeInTheDocument();
  });

  it("navigates to student groups when allocate clicked", async () => {
    axios.get.mockResolvedValue({ data: { students: [] } });
    renderStudentDashboard();

    await waitFor(() => {
      expect(screen.getByTestId("student-toolbar")).toBeInTheDocument();
    });

    const allocateButton = screen.getByText("Allocate Student");
    await userEvent.click(allocateButton);

    expect(mockNavigate).toHaveBeenCalledWith("/student-groups");
  });

  it("closes add student modal", async () => {
    axios.get.mockResolvedValue({ data: { students: [] } });
    renderStudentDashboard();

    await waitFor(() => {
      expect(screen.getByTestId("student-toolbar")).toBeInTheDocument();
    });

    const addButton = screen.getByText("Add Student");
    await userEvent.click(addButton);

    const closeButton = screen.getByText("Close");
    await userEvent.click(closeButton);

    expect(screen.queryByTestId("add-student-modal")).not.toBeInTheDocument();
  });

  it("shows success modal after saving student", async () => {
    axios.get.mockResolvedValue({ data: { students: [] } });
    renderStudentDashboard();

    await waitFor(() => {
      expect(screen.getByTestId("student-toolbar")).toBeInTheDocument();
    });

    const addButton = screen.getByText("Add Student");
    await userEvent.click(addButton);

    const saveButton = screen.getByText("Save Student");
    await userEvent.click(saveButton);

    expect(screen.getByText("Success!")).toBeInTheDocument();
    expect(screen.getByText("Student successfully added.")).toBeInTheDocument();
  });

  it("refreshes student list after adding student", async () => {
    const initialStudents = [];
    const updatedStudents = [
      {
        _id: "1",
        firstName: "New",
        lastName: "Student",
        mostRecentEnrollment: "PPL",
      },
    ];

    axios.get
      .mockResolvedValueOnce({ data: { students: initialStudents } })
      .mockResolvedValueOnce({ data: { students: updatedStudents } });

    renderStudentDashboard();

    await waitFor(() => {
      expect(screen.getByText("0 students")).toBeInTheDocument();
    });

    const addButton = screen.getByText("Add Student");
    await userEvent.click(addButton);

    const saveButton = screen.getByText("Save Student");
    await userEvent.click(saveButton);

    await waitFor(() => {
      expect(axios.get).toHaveBeenCalledTimes(2);
    });
  });
});
