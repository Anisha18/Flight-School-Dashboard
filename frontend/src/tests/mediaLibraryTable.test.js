import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import axios from "axios";
import MediaLibraryTable from "../components/mediaLibraryTable";

jest.mock("axios");
const mockedAxios = axios;

const mockNavigate = jest.fn();
jest.mock("react-router-dom", () => ({
  useNavigate: () => mockNavigate,
  BrowserRouter: ({ children }) => <div>{children}</div>,
}));

const renderWithRouter = (component) => {
  return render(component);
};

const mockCourses = [
  {
    id: "1",
    name: "Test Course 1",
    studentsEnrolled: 25,
    status: "Active",
    updatedAt: new Date().toISOString(),
    version: 1,
  },
  {
    id: "2",
    name: "Test Course 2",
    studentsEnrolled: 10,
    status: "Inactive",
    updatedAt: new Date(Date.now() - 86400000).toISOString(),
    version: 2,
  },
];

describe("MediaLibraryTable", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("renders loading state initially", () => {
    mockedAxios.get.mockImplementation(() => new Promise(() => {}));
    renderWithRouter(<MediaLibraryTable />);
    expect(screen.getByText("Loading…")).toBeInTheDocument();
  });

  test("renders courses data successfully", async () => {
    mockedAxios.get.mockResolvedValue({ data: mockCourses });
    renderWithRouter(<MediaLibraryTable />);

    await waitFor(() => {
      expect(screen.getByText("Test Course 1")).toBeInTheDocument();
      expect(screen.getByText("Test Course 2")).toBeInTheDocument();
      expect(screen.getByText("25")).toBeInTheDocument();
      expect(screen.getByText("10")).toBeInTheDocument();
    });
  });

  test("handles API error", async () => {
    mockedAxios.get.mockRejectedValue(new Error("API Error"));
    renderWithRouter(<MediaLibraryTable />);

    await waitFor(() => {
      expect(screen.getByText("API Error")).toBeInTheDocument();
    });
  });

  test("navigates to edit course when course name is clicked", async () => {
    mockedAxios.get.mockResolvedValue({ data: mockCourses });
    renderWithRouter(<MediaLibraryTable />);

    await waitFor(() => {
      const courseLink = screen.getByText("Test Course 1");
      fireEvent.click(courseLink);
      expect(mockNavigate).toHaveBeenCalledWith("/edit-course?id=1");
    });
  });

  test("toggles status dropdown when edit button is clicked", async () => {
    mockedAxios.get.mockResolvedValue({ data: mockCourses });
    renderWithRouter(<MediaLibraryTable />);

    await waitFor(() => {
      const editButtons = screen.getAllByTitle("Edit Status");
      fireEvent.click(editButtons[0]);
      expect(screen.getByText("Set Inactive")).toBeInTheDocument();
    });
  });

  test("updates course status successfully", async () => {
    mockedAxios.get.mockResolvedValue({ data: mockCourses });
    mockedAxios.put.mockResolvedValue({});
    renderWithRouter(<MediaLibraryTable />);

    await waitFor(() => {
      const editButtons = screen.getAllByTitle("Edit Status");
      fireEvent.click(editButtons[0]);
    });

    const toggleButton = screen.getByText("Set Inactive");
    fireEvent.click(toggleButton);

    await waitFor(() => {
      expect(mockedAxios.put).toHaveBeenCalledWith(
        `${process.env.REACT_APP_API_BASE}/api/course/1/status`,
        { status: "Inactive" }
      );
    });
  });

  test("formats last accessed date correctly", async () => {
    const todayDate = new Date().toISOString();
    const yesterdayDate = new Date(Date.now() - 86400000).toISOString();

    const coursesWithDates = [
      { ...mockCourses[0], updatedAt: todayDate },
      { ...mockCourses[1], updatedAt: yesterdayDate },
    ];

    mockedAxios.get.mockResolvedValue({ data: coursesWithDates });
    renderWithRouter(<MediaLibraryTable />);

    await waitFor(() => {
      expect(screen.getByText("Today")).toBeInTheDocument();
      expect(screen.getByText("Yesterday")).toBeInTheDocument();
    });
  });

  test('shows "View More Courses" button when there are more than 7 courses', async () => {
    const manyCourses = Array.from({ length: 10 }, (_, i) => ({
      ...mockCourses[0],
      id: `${i + 1}`,
      name: `Course ${i + 1}`,
    }));

    mockedAxios.get.mockResolvedValue({ data: manyCourses });
    renderWithRouter(<MediaLibraryTable />);

    await waitFor(() => {
      expect(screen.getByText("View More Courses")).toBeInTheDocument();
    });
  });

  test('loads more courses when "View More" is clicked', async () => {
    const manyCourses = Array.from({ length: 10 }, (_, i) => ({
      ...mockCourses[0],
      id: `${i + 1}`,
      name: `Course ${i + 1}`,
    }));

    mockedAxios.get.mockResolvedValue({ data: manyCourses });
    renderWithRouter(<MediaLibraryTable />);

    await waitFor(() => {
      const viewMoreButton = screen.getByText("View More Courses");
      fireEvent.click(viewMoreButton);
    });

    await waitFor(() => {
      expect(screen.getByText("Course 8")).toBeInTheDocument();
    });
  });

  test("displays empty state when no courses", async () => {
    mockedAxios.get.mockResolvedValue({ data: [] });
    renderWithRouter(<MediaLibraryTable />);

    await waitFor(() => {
      expect(screen.getByText("No courses yet.")).toBeInTheDocument();
    });
  });

  test("closes dropdown when clicking outside", async () => {
    mockedAxios.get.mockResolvedValue({ data: mockCourses });
    renderWithRouter(<MediaLibraryTable />);

    await waitFor(() => {
      const editButtons = screen.getAllByTitle("Edit Status");
      fireEvent.click(editButtons[0]);
      expect(screen.getByText("Set Inactive")).toBeInTheDocument();
    });

    fireEvent.mouseDown(document.body);

    await waitFor(() => {
      expect(screen.queryByText("Set Inactive")).not.toBeInTheDocument();
    });
  });
});
