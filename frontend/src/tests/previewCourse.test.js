/**
 * @file previewCourse.test.js
 *
 * End-to-end style unit tests for the PreviewCourse component.
 * Focus: course loading, navigation, module expansion, lesson selection,
 * media rendering, progress tracking, and user interactions.
 *
 * Key patterns:
 * - Mock axios for API calls and useNavigate for navigation.
 * - Test course data fetching, loading states, and error handling.
 * - Test module expansion, lesson selection, and content display.
 * - Use Testing Library queries that reflect user behavior.
 */

import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import axios from "axios";
import PreviewCourse from "../pages/previewCourse";

// Mock react-router-dom
const mockNavigate = jest.fn();
jest.mock("react-router-dom", () => ({
  useNavigate: () => mockNavigate,
  useSearchParams: () => [
    {
      get: jest.fn((key) => {
        if (key === "id") return "course123";
        return null;
      }),
    },
  ],
}));

// Mock axios
jest.mock("axios");
const mockedAxios = axios;

// Mock course data
const mockCourseData = {
  _id: "course123",
  title: "Aviation Safety Course",
  modules: [
    {
      _id: "module1",
      title: "Safety Fundamentals",
      lessons: [
        {
          _id: "lesson1",
          title: "Introduction to Aviation Safety",
          description: "Basic safety concepts",
          media: {
            kind: "mp4",
          },
        },
        {
          _id: "lesson2",
          title: "Safety Management Systems",
          description: "SMS implementation",
          media: {
            kind: "pdf",
          },
        },
      ],
    },
    {
      _id: "module2",
      title: "Emergency Procedures",
      lessons: [
        {
          _id: "lesson3",
          title: "Emergency Response",
          description: "How to handle emergencies",
          savedItems: [
            {
              type: "text",
              content: "Emergency procedures text content",
            },
            {
              type: "image",
              imageUrl: "uploads/emergency.jpg",
              content: "Emergency diagram",
            },
          ],
        },
      ],
    },
  ],
};

const mockLessonPages = {
  pages: [
    {
      objectKey: "page1.jpg",
      title: "Page 1",
    },
    {
      objectKey: "page2.jpg",
      title: "Page 2",
    },
  ],
};

// Helper: render the component
const renderPreviewCourse = () => {
  return render(<PreviewCourse />);
};

/* -------------------------------------------------------------------------- */
/*                               TESTS BEGIN                                   */
/* -------------------------------------------------------------------------- */

describe("PreviewCourse component (.js)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockedAxios.get.mockClear();
  });

  /**
   * Test: Shows loading state initially.
   * Expectation: Loading message is displayed while course data is being fetched.
   */
  test("shows loading state initially", () => {
    mockedAxios.get.mockImplementation(() => new Promise(() => {})); // Never resolves
    renderPreviewCourse();

    expect(screen.getByText("Loading course...")).toBeInTheDocument();
  });

  /**
   * Test: Fetches and displays course data successfully.
   * Expectation: Course title and modules are displayed after successful API call.
   */
  test("fetches and displays course data successfully", async () => {
    mockedAxios.get.mockResolvedValueOnce({ data: mockCourseData });
    renderPreviewCourse();

    await waitFor(() => {
      expect(screen.getByText("Aviation Safety Course")).toBeInTheDocument();
    });

    expect(screen.getByText("Safety Fundamentals")).toBeInTheDocument();
    expect(screen.getByText("Emergency Procedures")).toBeInTheDocument();
    expect(screen.getByText("Course Preview")).toBeInTheDocument();
  });

  /**
   * Test: Shows course not found when API returns null.
   * Expectation: "Course not found" message is displayed.
   */
  test("shows course not found when API returns null", async () => {
    mockedAxios.get.mockResolvedValueOnce({ data: null });
    renderPreviewCourse();

    await waitFor(() => {
      expect(screen.getByText("Course not found.")).toBeInTheDocument();
    });
  });

  /**
   * Test: Handles API error gracefully.
   * Expectation: Loading stops and course not found is shown on API error.
   */
  test("handles API error gracefully", async () => {
    mockedAxios.get.mockRejectedValueOnce(new Error("API Error"));
    renderPreviewCourse();

    await waitFor(() => {
      expect(screen.getByText("Course not found.")).toBeInTheDocument();
    });
  });

  /**
   * Test: Back button navigates to edit course page.
   * Expectation: Clicking back button calls navigate with correct URL.
   */
  test("back button navigates to edit course page", async () => {
    mockedAxios.get.mockResolvedValueOnce({ data: mockCourseData });
    renderPreviewCourse();

    await waitFor(() => {
      expect(screen.getByText("Course Preview")).toBeInTheDocument();
    });

    const backButton = document.querySelector(".back-button-pc");
    await userEvent.click(backButton);

    expect(mockNavigate).toHaveBeenCalledWith("/edit-course?id=course123");
  });

  /**
   * Test: Module expansion and collapse functionality.
   * Expectation: Clicking module header toggles module content visibility.
   */
  test("toggles module expansion when clicked", async () => {
    mockedAxios.get.mockResolvedValueOnce({ data: mockCourseData });
    renderPreviewCourse();

    await waitFor(() => {
      expect(screen.getByText("Safety Fundamentals")).toBeInTheDocument();
    });

    const moduleHeader = screen.getByText("Safety Fundamentals").closest(".module-section-header-pc");

    // Initially collapsed - lessons should not be visible
    expect(screen.queryByText("Introduction to Aviation Safety")).not.toBeInTheDocument();

    // Click to expand
    await userEvent.click(moduleHeader);
    expect(screen.getByText("Introduction to Aviation Safety")).toBeInTheDocument();
    expect(screen.getByText("Safety Management Systems")).toBeInTheDocument();

    // Click to collapse
    await userEvent.click(moduleHeader);
    expect(screen.queryByText("Introduction to Aviation Safety")).not.toBeInTheDocument();
  });

  /**
   * Test: Displays lesson count correctly.
   * Expectation: Module shows correct number of lessons.
   */
  test("displays correct lesson count for modules", async () => {
    mockedAxios.get.mockResolvedValueOnce({ data: mockCourseData });
    renderPreviewCourse();

    await waitFor(() => {
      expect(screen.getByText("2 Lessons")).toBeInTheDocument(); // Safety Fundamentals
      expect(screen.getByText("1 Lessons")).toBeInTheDocument(); // Emergency Procedures
    });
  });

  /**
   * Test: Lesson selection displays content placeholder.
   * Expectation: Selecting a lesson shows the lesson content area.
   */
  test("shows content placeholder when no lesson is selected", async () => {
    mockedAxios.get.mockResolvedValueOnce({ data: mockCourseData });
    renderPreviewCourse();

    await waitFor(() => {
      expect(screen.getByText("Select a lesson to preview")).toBeInTheDocument();
    });
  });

  /**
   * Test: Video lesson content display.
   * Expectation: MP4 lessons show video player with correct source.
   */
  test("displays video content for MP4 lessons", async () => {
    mockedAxios.get.mockResolvedValueOnce({ data: mockCourseData });
    renderPreviewCourse();

    await waitFor(() => {
      expect(screen.getByText("Safety Fundamentals")).toBeInTheDocument();
    });

    // Expand module and select video lesson
    const moduleHeader = screen.getByText("Safety Fundamentals").closest(".module-section-header-pc");
    await userEvent.click(moduleHeader);

    const videoLesson = screen.getByText("Introduction to Aviation Safety");
    await userEvent.click(videoLesson.closest(".lesson-item-pc"));

    const video = document.querySelector("video");
    expect(video).toBeInTheDocument();
    expect(video.querySelector("source")).toHaveAttribute(
      "src",
      "http://localhost:3001/api/media/lesson/lesson1/stream"
    );
  });

  /**
   * Test: PDF lesson content display with pages.
   * Expectation: PDF lessons fetch and display slide pages.
   */
  test("displays PDF slides for PDF lessons", async () => {
    mockedAxios.get
      .mockResolvedValueOnce({ data: mockCourseData })
      .mockResolvedValueOnce({ data: mockLessonPages });

    renderPreviewCourse();

    await waitFor(() => {
      expect(screen.getByText("Safety Fundamentals")).toBeInTheDocument();
    });

    // Expand module and select PDF lesson
    const moduleHeader = screen.getByText("Safety Fundamentals").closest(".module-section-header-pc");
    await userEvent.click(moduleHeader);

    const pdfLesson = screen.getByText("Safety Management Systems");
    await userEvent.click(pdfLesson.closest(".lesson-item-pc"));

    await waitFor(() => {
      expect(screen.getByText("Page 1")).toBeInTheDocument();
      expect(screen.getByText("Page 2")).toBeInTheDocument();
    });

    // Check images are rendered
    const slideImages = document.querySelectorAll(".slide-image");
    expect(slideImages).toHaveLength(2);
  });

  /**
   * Test: PDF lesson without pages shows loading message.
   * Expectation: When pages API fails, show generation message.
   */
  test("shows generation message when PDF pages are not available", async () => {
    mockedAxios.get
      .mockResolvedValueOnce({ data: mockCourseData })
      .mockRejectedValueOnce(new Error("Pages not ready"));

    renderPreviewCourse();

    await waitFor(() => {
      expect(screen.getByText("Safety Fundamentals")).toBeInTheDocument();
    });

    // Expand module and select PDF lesson
    const moduleHeader = screen.getByText("Safety Fundamentals").closest(".module-section-header-pc");
    await userEvent.click(moduleHeader);

    const pdfLesson = screen.getByText("Safety Management Systems");
    await userEvent.click(pdfLesson.closest(".lesson-item-pc"));

    await waitFor(() => {
      expect(screen.getByText("Pages are being generated... please check later.")).toBeInTheDocument();
    });
  });

  /**
   * Test: Manual content display for lessons with savedItems.
   * Expectation: Text and image content from savedItems is displayed.
   */
  test("displays manual content for lessons with savedItems", async () => {
    mockedAxios.get.mockResolvedValueOnce({ data: mockCourseData });
    renderPreviewCourse();

    await waitFor(() => {
      expect(screen.getByText("Emergency Procedures")).toBeInTheDocument();
    });

    // Expand module and select manual content lesson
    const moduleHeader = screen.getByText("Emergency Procedures").closest(".module-section-header-pc");
    await userEvent.click(moduleHeader);

    const manualLesson = screen.getByText("Emergency Response");
    await userEvent.click(manualLesson.closest(".lesson-item-pc"));

    await waitFor(() => {
      expect(screen.getByText("Emergency procedures text content")).toBeInTheDocument();
    });

    // Check image content
    const image = screen.getByAltText("Emergency diagram");
    expect(image).toBeInTheDocument();
    expect(image).toHaveAttribute(
      "src",
      "http://localhost:3001/api/media/image/emergency.jpg"
    );
  });

  /**
   * Test: Image error handling in manual content.
   * Expectation: Broken images show placeholder.
   */
  test("handles image errors in manual content", async () => {
    mockedAxios.get.mockResolvedValueOnce({ data: mockCourseData });
    renderPreviewCourse();

    await waitFor(() => {
      expect(screen.getByText("Emergency Procedures")).toBeInTheDocument();
    });

    // Expand module and select manual content lesson
    const moduleHeader = screen.getByText("Emergency Procedures").closest(".module-section-header-pc");
    await userEvent.click(moduleHeader);

    const manualLesson = screen.getByText("Emergency Response");
    await userEvent.click(manualLesson.closest(".lesson-item-pc"));

    await waitFor(() => {
      const image = screen.getByAltText("Emergency diagram");
      expect(image).toBeInTheDocument();
    });

    const image = screen.getByAltText("Emergency diagram");

    // Simulate image error
    const errorEvent = new Event("error");
    image.dispatchEvent(errorEvent);

    expect(image.src).toBe("https://via.placeholder.com/200?text=Image+Unavailable");
  });

  /**
   * Test: Lesson completion checkbox functionality.
   * Expectation: Checking lesson completion updates state.
   */
  test("handles lesson completion checkbox", async () => {
    mockedAxios.get.mockResolvedValueOnce({ data: mockCourseData });
    renderPreviewCourse();

    await waitFor(() => {
      expect(screen.getByText("Safety Fundamentals")).toBeInTheDocument();
    });

    // Expand module
    const moduleHeader = screen.getByText("Safety Fundamentals").closest(".module-section-header-pc");
    await userEvent.click(moduleHeader);

    // Find and check lesson completion checkbox
    const checkboxes = document.querySelectorAll('input[type="checkbox"]');
    expect(checkboxes[0]).not.toBeChecked();

    await userEvent.click(checkboxes[0]);
    expect(checkboxes[0]).toBeChecked();
  });

  /**
   * Test: Progress calculation and display.
   * Expectation: Module progress is calculated and displayed correctly.
   */
  test("calculates and displays module progress correctly", async () => {
    mockedAxios.get.mockResolvedValueOnce({ data: mockCourseData });
    renderPreviewCourse();

    await waitFor(() => {
      expect(screen.getByText("Safety Fundamentals")).toBeInTheDocument();
    });

    // Expand module
    const moduleHeader = screen.getByText("Safety Fundamentals").closest(".module-section-header-pc");
    await userEvent.click(moduleHeader);

    // Initially 0% progress
    expect(screen.getByText("0%")).toBeInTheDocument();

    // Complete one lesson (50% of 2 lessons)
    const checkboxes = document.querySelectorAll('input[type="checkbox"]');
    await userEvent.click(checkboxes[0]);

    expect(screen.getByText("50%")).toBeInTheDocument();

    // Complete second lesson (100%)
    await userEvent.click(checkboxes[1]);
    expect(screen.getByText("100%")).toBeInTheDocument();
  });

  /**
   * Test: Active lesson state styling.
   * Expectation: Selected lesson has active class applied.
   */
  test("applies active state to selected lesson", async () => {
    mockedAxios.get.mockResolvedValueOnce({ data: mockCourseData });
    renderPreviewCourse();

    await waitFor(() => {
      expect(screen.getByText("Safety Fundamentals")).toBeInTheDocument();
    });

    // Expand module
    const moduleHeader = screen.getByText("Safety Fundamentals").closest(".module-section-header-pc");
    await userEvent.click(moduleHeader);

    // Select lesson
    const lessonItem = screen.getByText("Introduction to Aviation Safety").closest(".lesson-item-pc");
    await userEvent.click(lessonItem);

    expect(lessonItem).toHaveClass("active");
  });

  /**
   * Test: Lesson content title updates.
   * Expectation: Right column title changes to selected lesson title.
   */
  test("updates lesson content title when lesson is selected", async () => {
    mockedAxios.get.mockResolvedValueOnce({ data: mockCourseData });
    renderPreviewCourse();

    await waitFor(() => {
      expect(screen.getByText("Safety Fundamentals")).toBeInTheDocument();
    });

    // Initially shows default title
    expect(screen.getByText("Lesson Content")).toBeInTheDocument();

    // Expand module and select lesson
    const moduleHeader = screen.getByText("Safety Fundamentals").closest(".module-section-header-pc");
    await userEvent.click(moduleHeader);

    const lessonItem = screen.getByText("Introduction to Aviation Safety").closest(".lesson-item-pc");
    await userEvent.click(lessonItem);

    // Title should update to lesson title - check there are now two instances of the lesson title
    const lessonTitles = screen.getAllByText("Introduction to Aviation Safety");
    expect(lessonTitles.length).toBeGreaterThan(1);
  });

  /**
   * Test: Lesson selection updates content title.
   * Expectation: Content area title changes when lesson is selected.
   */
  test("shows lesson title in content area when lesson is selected", async () => {
    mockedAxios.get.mockResolvedValueOnce({ data: mockCourseData });
    renderPreviewCourse();

    await waitFor(() => {
      expect(screen.getByText("Safety Fundamentals")).toBeInTheDocument();
    });

    // Expand module and select lesson
    const moduleHeader = screen.getByText("Safety Fundamentals").closest(".module-section-header-pc");
    await userEvent.click(moduleHeader);

    const lessonItem = screen.getByText("Introduction to Aviation Safety").closest(".lesson-item-pc");
    await userEvent.click(lessonItem);

    // Check that lesson title appears in content area
    const contentTitle = document.querySelector(".column-title-pc");
    expect(contentTitle).toHaveTextContent("Introduction to Aviation Safety");
  });

  /**
   * Test: Handles course with no modules.
   * Expectation: Shows appropriate message when course has no modules.
   */
  test("handles course with no modules", async () => {
    const emptyModulesCourse = {
      ...mockCourseData,
      modules: [],
    };

    mockedAxios.get.mockResolvedValueOnce({ data: emptyModulesCourse });
    renderPreviewCourse();

    await waitFor(() => {
      expect(screen.getByText("No modules available.")).toBeInTheDocument();
    });
  });

  /**
   * Test: Module with no lessons shows correct count.
   * Expectation: Module with empty lessons array shows "0 Lessons".
   */
  test("handles modules with no lessons", async () => {
    const noLessonsCourse = {
      ...mockCourseData,
      modules: [
        {
          _id: "module1",
          title: "Empty Module",
          lessons: [],
        },
      ],
    };

    mockedAxios.get.mockResolvedValueOnce({ data: noLessonsCourse });
    renderPreviewCourse();

    await waitFor(() => {
      expect(screen.getByText("0 Lessons")).toBeInTheDocument();
    });
  });

  /**
   * Test: Expand icon changes based on module state.
   * Expectation: Icon switches between expand_more and expand_less.
   */
  test("changes expand icon based on module state", async () => {
    mockedAxios.get.mockResolvedValueOnce({ data: mockCourseData });
    renderPreviewCourse();

    await waitFor(() => {
      expect(screen.getByText("Safety Fundamentals")).toBeInTheDocument();
    });

    const moduleHeader = screen.getByText("Safety Fundamentals").closest(".module-section-header-pc");
    const expandIcon = moduleHeader.querySelector(".material-symbols-outlined");

    // Initially collapsed - should show expand_more
    expect(expandIcon.textContent).toBe("expand_more");

    // Click to expand
    await userEvent.click(moduleHeader);
    expect(expandIcon.textContent).toBe("expand_less");

    // Click to collapse
    await userEvent.click(moduleHeader);
    expect(expandIcon.textContent).toBe("expand_more");
  });

  /**
   * Test: Course ID parameter handling.
   * Expectation: Component uses course ID from URL parameters.
   */
  test("uses course ID from URL parameters", async () => {
    mockedAxios.get.mockResolvedValueOnce({ data: mockCourseData });
    renderPreviewCourse();

    await waitFor(() => {
      expect(mockedAxios.get).toHaveBeenCalledWith("http://localhost:3001/api/course/course123");
    });
  });

  /**
   * Test: Component structure and CSS classes.
   * Expectation: Main containers and sections have correct CSS classes.
   */
  test("has correct component structure and CSS classes", async () => {
    mockedAxios.get.mockResolvedValueOnce({ data: mockCourseData });
    const { container } = renderPreviewCourse();

    await waitFor(() => {
      expect(screen.getByText("Aviation Safety Course")).toBeInTheDocument();
    });

    // Check main containers
    expect(container.querySelector(".dashboard-pc")).toBeInTheDocument();
    expect(container.querySelector(".preview-course-container-pc")).toBeInTheDocument();
    expect(container.querySelector(".course-content-columns-pc")).toBeInTheDocument();
    expect(container.querySelector(".course-modules-column-pc")).toBeInTheDocument();
    expect(container.querySelector(".course-content-column-pc")).toBeInTheDocument();
  });

  /**
   * Test: API base URL configuration.
   * Expectation: Uses correct API base URL for requests.
   */
  test("uses correct API base URL", async () => {
    mockedAxios.get.mockResolvedValueOnce({ data: mockCourseData });
    renderPreviewCourse();

    await waitFor(() => {
      expect(mockedAxios.get).toHaveBeenCalledWith(
        expect.stringContaining("http://localhost:3001/api/course/")
      );
    });
  });

  /**
   * Test: Material Icons are rendered correctly.
   * Expectation: Back arrow and expand icons are present.
   */
  test("renders material icons correctly", async () => {
    mockedAxios.get.mockResolvedValueOnce({ data: mockCourseData });
    renderPreviewCourse();

    await waitFor(() => {
      expect(screen.getByText("Aviation Safety Course")).toBeInTheDocument();
    });

    // Check back arrow icon
    const backIcon = document.querySelector(".material-symbols-outlined");
    expect(backIcon.textContent).toBe("arrow_back");
  });

  /**
   * Test: Manual content with empty savedItems.
   * Expectation: Shows no content message when savedItems array is empty.
   */
  test("handles manual content with empty savedItems", async () => {
    const courseWithEmptySavedItems = {
      ...mockCourseData,
      modules: [
        {
          _id: "module1",
          title: "Test Module",
          lessons: [
            {
              _id: "lesson1",
              title: "Test Lesson",
              savedItems: [],
            },
          ],
        },
      ],
    };

    mockedAxios.get.mockResolvedValueOnce({ data: courseWithEmptySavedItems });
    renderPreviewCourse();

    await waitFor(() => {
      expect(screen.getByText("Test Module")).toBeInTheDocument();
    });

    // Expand module and select lesson
    const moduleHeader = screen.getByText("Test Module").closest(".module-section-header-pc");
    await userEvent.click(moduleHeader);

    const lessonItem = screen.getByText("Test Lesson").closest(".lesson-item-pc");
    await userEvent.click(lessonItem);

    expect(screen.getByText("No manual text or image content.")).toBeInTheDocument();
  });

  /**
   * Test: PPT lesson handling (same as PDF).
   * Expectation: PPT lessons are handled the same way as PDF lessons.
   */
  test("handles PPT lessons like PDF lessons", async () => {
    const pptCourse = {
      ...mockCourseData,
      modules: [
        {
          _id: "module1",
          title: "PPT Module",
          lessons: [
            {
              _id: "lesson1",
              title: "PPT Lesson",
              media: {
                kind: "pptx",
              },
            },
          ],
        },
      ],
    };

    mockedAxios.get
      .mockResolvedValueOnce({ data: pptCourse })
      .mockResolvedValueOnce({ data: mockLessonPages });

    renderPreviewCourse();

    await waitFor(() => {
      expect(screen.getByText("PPT Module")).toBeInTheDocument();
    });

    // Expand module and select PPT lesson
    const moduleHeader = screen.getByText("PPT Module").closest(".module-section-header-pc");
    await userEvent.click(moduleHeader);

    const pptLesson = screen.getByText("PPT Lesson");
    await userEvent.click(pptLesson.closest(".lesson-item-pc"));

    await waitFor(() => {
      expect(screen.getByText("Page 1")).toBeInTheDocument();
      expect(screen.getByText("Page 2")).toBeInTheDocument();
    });
  });

  /**
   * Test: Modules without lessons don't show expand icon.
   * Expectation: Empty modules don't have clickable expand behavior.
   */
  test("modules without lessons don't show expand icon", async () => {
    const noLessonsCourse = {
      ...mockCourseData,
      modules: [
        {
          _id: "module1",
          title: "Empty Module",
          lessons: [],
        },
      ],
    };

    mockedAxios.get.mockResolvedValueOnce({ data: noLessonsCourse });
    renderPreviewCourse();

    await waitFor(() => {
      expect(screen.getByText("Empty Module")).toBeInTheDocument();
    });

    const moduleHeader = screen.getByText("Empty Module").closest(".module-section-header-pc");
    const expandIcon = moduleHeader.querySelector(".material-symbols-outlined");

    expect(expandIcon).toBeNull();
    expect(moduleHeader).not.toHaveClass("clickable");
  });

  /**
   * Test: Component handles empty lesson descriptions.
   * Expectation: Lessons without descriptions still render correctly.
   */
  test("handles lessons without descriptions", async () => {
    const courseWithoutDescriptions = {
      ...mockCourseData,
      modules: [
        {
          _id: "module1",
          title: "Test Module",
          lessons: [
            {
              _id: "lesson1",
              title: "Lesson Without Description",
              // No description field
              media: {
                kind: "mp4",
              },
            },
          ],
        },
      ],
    };

    mockedAxios.get.mockResolvedValueOnce({ data: courseWithoutDescriptions });
    renderPreviewCourse();

    await waitFor(() => {
      expect(screen.getByText("Test Module")).toBeInTheDocument();
    });

    // Expand module
    const moduleHeader = screen.getByText("Test Module").closest(".module-section-header-pc");
    await userEvent.click(moduleHeader);

    // Lesson should render without description
    expect(screen.getByText("Lesson Without Description")).toBeInTheDocument();
  });
});