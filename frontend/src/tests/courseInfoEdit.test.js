import React from "react";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import axios from "axios";
process.env.REACT_APP_API_BASE = "http://api";

// Mock axios
jest.mock("axios");

// Create mock hooks before importing component
const mockNavigate = jest.fn();
const mockSearchParams = new URLSearchParams();
mockSearchParams.set("id", "course123");

// Mock react-router-dom
jest.mock("react-router-dom");

// Import component after mocks are set up
import CourseInfoEdit from "../components/courseInfoEdit";

// Mock child components
jest.mock("../components/successMessage.js", () => {
  return function SuccessMessage({ show, message, onClose }) {
    if (!show) return null;
    return (
      <div data-testid="success-message" onClick={onClose}>
        {message}
      </div>
    );
  };
});

jest.mock("../components/addModule", () => {
  return function AddModule({ visible, onClose, onAddDraft }) {
    if (!visible) return null;
    return (
      <div data-testid="add-module-modal">
        <button
          onClick={() => {
            onAddDraft({
              title: "New Module",
              lessonTitle: "First Lesson",
              file: null,
            });
          }}
        >
          Add Draft Module
        </button>
        <button onClick={onClose}>Close</button>
      </div>
    );
  };
});

jest.mock("../components/addLesson", () => {
  return function AddLesson({ visible, onClose, onAddDraft }) {
    if (!visible) return null;
    return (
      <div data-testid="add-lesson-modal">
        <button
          onClick={() => {
            onAddDraft({
              title: "New Lesson",
              file: null,
            });
          }}
        >
          Add Draft Lesson
        </button>
        <button onClick={onClose}>Close</button>
      </div>
    );
  };
});

// Helper: setup axios mocks and render component
const renderCourseInfoEdit = (opts = {}) => {
  const {
    courseId = "course123",
    courseData = {
      _id: "course123",
      title: "Test Course",
      accessGroups: [{ _id: "g1", name: "Group 1" }],
      modules: [
        {
          _id: "m1",
          title: "Module 1",
          lessons: [
            { _id: "l1", title: "Lesson 1" },
            { _id: "l2", title: "Lesson 2" },
          ],
        },
        {
          _id: "m2",
          title: "Module 2",
          lessons: [],
        },
      ],
    },
    groupsData = [
      { _id: "g1", name: "Group 1" },
      { _id: "g2", name: "Group 2" },
      { _id: "g3", name: "Group 3" },
    ],
    getShouldFail = false,
    putShouldFail = false,
    deleteShouldFail = false,
  } = opts;

  // Set API base
  process.env.REACT_APP_API_BASE = "http://api";

  // Mock GET requests
  axios.get.mockImplementation((url) => {
    if (getShouldFail) {
      return Promise.reject(new Error("Failed to load"));
    }

    if (url.includes("/api/course/")) {
      return Promise.resolve({ data: courseData });
    }
    if (url.includes("/api/groups")) {
      return Promise.resolve({ data: groupsData });
    }
    return Promise.resolve({ data: {} });
  });

  // Mock POST requests
  axios.post.mockResolvedValue({ data: { ok: true } });

  // Mock PUT requests
  if (putShouldFail) {
    axios.put.mockRejectedValue({
      response: { data: { message: "Failed to update" } },
    });
  } else {
    axios.put.mockResolvedValue({ data: { ok: true } });
  }

  // Mock DELETE requests
  if (deleteShouldFail) {
    axios.delete.mockRejectedValue({
      response: { data: { message: "Failed to delete" } },
    });
  } else {
    axios.delete.mockResolvedValue({ data: { ok: true } });
  }

  const utils = render(<CourseInfoEdit />);

  return { ...utils };
};

/* -------------------------------------------------------------------------- */
/*                               TESTS BEGIN                                   */
/* -------------------------------------------------------------------------- */

describe("CourseInfoEdit component", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockNavigate.mockClear();
  });

  /**
   * Test: Loads and displays course data
   */
  test("loads and displays course data", async () => {
    renderCourseInfoEdit();

    await waitFor(() => {
      expect(axios.get).toHaveBeenCalledWith("http://api/api/course/course123");
      expect(axios.get).toHaveBeenCalledWith("http://api/api/groups");
    });

    expect(screen.getByDisplayValue("Test Course")).toBeInTheDocument();
  });

  /**
   * Test: Displays groups with correct selection
   */
  test("displays groups with correct selection", async () => {
    renderCourseInfoEdit();

    await waitFor(() => expect(axios.get).toHaveBeenCalled());

    expect(screen.getByText("Group 1")).toBeInTheDocument();
    expect(screen.getByText("Group 2")).toBeInTheDocument();
    expect(screen.getByText("Group 3")).toBeInTheDocument();

    const group1 = screen.getByText("Group 1");
    expect(group1.className).toContain("selected");
  });

  /**
   * Test: Can toggle group selection
   */
  test("can toggle group selection", async () => {
    renderCourseInfoEdit();

    await waitFor(() => expect(axios.get).toHaveBeenCalled());

    const group2 = screen.getByText("Group 2");
    expect(group2.className).not.toContain("selected");

    await userEvent.click(group2);
    expect(group2.className).toContain("selected");

    await userEvent.click(group2);
    expect(group2.className).not.toContain("selected");
  });

  /**
   * Test: Displays modules list
   */
  test("displays modules list", async () => {
    renderCourseInfoEdit();

    await waitFor(() => expect(axios.get).toHaveBeenCalled());

    expect(screen.getByText("Module 1")).toBeInTheDocument();
    expect(screen.getByText("Module 2")).toBeInTheDocument();
  });

  /**
   * Test: Can click module to view details
   */
  test("can click module to view details", async () => {
    renderCourseInfoEdit();

    await waitFor(() => expect(axios.get).toHaveBeenCalled());

    const module1 = screen.getByText("Module 1");
    await userEvent.click(module1);

    await waitFor(() => {
      expect(screen.getByText("Lessons")).toBeInTheDocument();
      expect(screen.getByText("Lesson 1")).toBeInTheDocument();
      expect(screen.getByText("Lesson 2")).toBeInTheDocument();
    });
  });

  /**
   * Test: Can edit course title
   */
  test("can edit course title", async () => {
    renderCourseInfoEdit();

    await waitFor(() => expect(axios.get).toHaveBeenCalled());

    const titleInput = screen.getByPlaceholderText("Enter course title");
    await userEvent.clear(titleInput);
    await userEvent.type(titleInput, "Updated Course Title");

    expect(titleInput.value).toBe("Updated Course Title");
  });

  /**
   * Test: Opens Add Module modal
   */
  test("opens Add Module modal", async () => {
    renderCourseInfoEdit();

    await waitFor(() => expect(axios.get).toHaveBeenCalled());

    const addButton = screen.getByText("Add Module");
    await userEvent.click(addButton);

    expect(screen.getByTestId("add-module-modal")).toBeInTheDocument();
  });

  /**
   * Test: Can add draft module
   */
  test("can add draft module", async () => {
    renderCourseInfoEdit();

    await waitFor(() => expect(axios.get).toHaveBeenCalled());

    const addButton = screen.getByText("Add Module");
    await userEvent.click(addButton);

    const addDraftButton = screen.getByText("Add Draft Module");
    await userEvent.click(addDraftButton);

    await waitFor(() => {
      expect(screen.getByText("New Module")).toBeInTheDocument();
    });

    expect(screen.getByText("Draft")).toBeInTheDocument();
  });

  /**
   * Test: Opens Add Lesson modal when module is selected
   */
  test("opens Add Lesson modal when module is selected", async () => {
    renderCourseInfoEdit();

    await waitFor(() => expect(axios.get).toHaveBeenCalled());

    await userEvent.click(screen.getByText("Module 1"));

    await waitFor(() => {
      expect(screen.getByText("Add New Lesson")).toBeInTheDocument();
    });

    await userEvent.click(screen.getByText("Add New Lesson"));

    expect(screen.getByTestId("add-lesson-modal")).toBeInTheDocument();
  });

  /**
   * Test: Can add draft lesson to selected module
   */
  test("can add draft lesson to selected module", async () => {
    renderCourseInfoEdit();

    await waitFor(() => expect(axios.get).toHaveBeenCalled());

    await userEvent.click(screen.getByText("Module 1"));

    await waitFor(() => {
      expect(screen.getByText("Add New Lesson")).toBeInTheDocument();
    });

    await userEvent.click(screen.getByText("Add New Lesson"));

    const addDraftButton = screen.getByText("Add Draft Lesson");
    await userEvent.click(addDraftButton);

    await waitFor(() => {
      expect(screen.getByText("New Lesson")).toBeInTheDocument();
    });
  });

  /**
   * Test: Shows delete module confirmation
   */
  test("shows delete module confirmation", async () => {
    renderCourseInfoEdit();

    await waitFor(() => expect(axios.get).toHaveBeenCalled());

    await userEvent.click(screen.getByText("Module 1"));

    await waitFor(() => {
      expect(screen.getByText("Delete Module")).toBeInTheDocument();
    });

    await userEvent.click(screen.getByText("Delete Module"));

    expect(screen.getByText("Confirm Module Deletion?")).toBeInTheDocument();
  });

  /**
   * Test: Can cancel module deletion
   */
  test("can cancel module deletion", async () => {
    renderCourseInfoEdit();

    await waitFor(() => expect(axios.get).toHaveBeenCalled());

    await userEvent.click(screen.getByText("Module 1"));

    await waitFor(() => {
      expect(screen.getByText("Delete Module")).toBeInTheDocument();
    });

    await userEvent.click(screen.getByText("Delete Module"));

    const cancelButton = screen.getByRole("button", { name: /cancel/i });
    await userEvent.click(cancelButton);

    await waitFor(() => {
      expect(
        screen.queryByText("Confirm Module Deletion?")
      ).not.toBeInTheDocument();
    });
  });

  /**
   * Test: Successfully saves course
   */
  test("successfully saves course with updated title", async () => {
    renderCourseInfoEdit();

    await waitFor(() => expect(axios.get).toHaveBeenCalled());

    const titleInput = screen.getByPlaceholderText("Enter course title");
    await userEvent.clear(titleInput);
    await userEvent.type(titleInput, "New Title");

    const saveButton = screen.getByText("Save Course");
    await userEvent.click(saveButton);

    await waitFor(() => {
      expect(axios.put).toHaveBeenCalledWith(
        "http://api/api/course/course123",
        expect.objectContaining({
          title: "New Title",
        })
      );
    });

    expect(screen.getByText("Course saved successfully")).toBeInTheDocument();
  });

  /**
   * Test: Shows error when save fails
   */
  test("shows error when save fails", async () => {
    renderCourseInfoEdit({ putShouldFail: true });

    await waitFor(() => expect(axios.get).toHaveBeenCalled());

    const saveButton = screen.getByText("Save Course");
    await userEvent.click(saveButton);

    await waitFor(() => {
      expect(screen.getByText(/Failed to update/i)).toBeInTheDocument();
    });
  });

  /**
   * Test: Deletes course and navigates back
   */
  test("deletes course and navigates back", async () => {
    renderCourseInfoEdit();

    await waitFor(() => expect(axios.get).toHaveBeenCalled());

    const deleteButton = screen.getByText("Delete Course");
    await userEvent.click(deleteButton);

    await waitFor(() => {
      expect(axios.delete).toHaveBeenCalledWith(
        "http://api/api/course/course123"
      );
      expect(mockNavigate).toHaveBeenCalledWith(-1);
    });
  });

  /**
   * Test: Can cancel out of module detail view
   */
  test("can cancel out of module detail view", async () => {
    renderCourseInfoEdit();

    await waitFor(() => expect(axios.get).toHaveBeenCalled());

    await userEvent.click(screen.getByText("Module 1"));

    await waitFor(() => {
      expect(screen.getByText("Lessons")).toBeInTheDocument();
    });

    const cancelButtons = screen.getAllByText("Cancel");
    await userEvent.click(cancelButtons[0]);

    await waitFor(() => {
      expect(screen.queryByText("Lessons")).not.toBeInTheDocument();
    });
  });

  /**
   * Test: Saves draft modules on save
   */
  test("saves draft modules when saving course", async () => {
    renderCourseInfoEdit();

    await waitFor(() => expect(axios.get).toHaveBeenCalled());

    await userEvent.click(screen.getByText("Add Module"));
    await userEvent.click(screen.getByText("Add Draft Module"));

    await waitFor(() => {
      expect(screen.getByText("New Module")).toBeInTheDocument();
    });

    const saveButton = screen.getByText("Save Course");
    await userEvent.click(saveButton);

    await waitFor(() => {
      expect(axios.post).toHaveBeenCalledWith(
        "http://api/api/course/course123/modules",
        expect.objectContaining({
          title: "New Module",
        })
      );
    });
  });

  /**
   * Test: Deletes draft module without API call
   */
  test("deletes draft module without API call", async () => {
    renderCourseInfoEdit();

    await waitFor(() => expect(axios.get).toHaveBeenCalled());

    await userEvent.click(screen.getByText("Add Module"));
    await userEvent.click(screen.getByText("Add Draft Module"));

    await waitFor(() => {
      expect(screen.getByText("New Module")).toBeInTheDocument();
    });

    await userEvent.click(screen.getByText("New Module"));

    await waitFor(() => {
      expect(screen.getByText("Delete Module")).toBeInTheDocument();
    });

    await userEvent.click(screen.getByText("Delete Module"));

    const deleteConfirmButton = screen.getByRole("button", { name: /delete/i });
    await userEvent.click(deleteConfirmButton);

    await waitFor(() => {
      expect(screen.queryByText("New Module")).not.toBeInTheDocument();
    });

    expect(axios.delete).not.toHaveBeenCalled();
  });

  /**
   * Test: Success message can be closed
   */
  test("success message can be closed", async () => {
    renderCourseInfoEdit();

    await waitFor(() => expect(axios.get).toHaveBeenCalled());

    await userEvent.click(screen.getByText("Add Module"));
    await userEvent.click(screen.getByText("Add Draft Module"));

    await waitFor(() => {
      expect(screen.getByTestId("success-message")).toBeInTheDocument();
    });

    await userEvent.click(screen.getByTestId("success-message"));

    await waitFor(() => {
      expect(screen.queryByTestId("success-message")).not.toBeInTheDocument();
    });
  });
});
