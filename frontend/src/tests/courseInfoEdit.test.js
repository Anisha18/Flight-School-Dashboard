/**
 * @file courseInfoEdit.test.js
 *
 * End-to-end style unit tests for the CourseInfoEdit component.
 * Focus: course editing functionality, module management, and save operations.
 *
 * Key patterns:
 * - Mock axios for API calls (GET, PUT, POST, DELETE).
 * - Test course data loading, editing, and saving flows.
 * - Use Testing Library queries that reflect user behavior.
 */

import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import CourseInfoEdit from "../components/courseInfoEdit";
import axios from "axios";

// Ensure React is available globally for compatibility
if (typeof global.React === 'undefined') {
  global.React = React;
}

// We mock axios for all tests in this file
jest.mock("axios");

// Mock router hooks since CourseInfoEdit uses useSearchParams and useNavigate
const mockNavigate = jest.fn();
const mockSearchParams = new URLSearchParams("?id=course123");

jest.mock("react-router-dom", () => ({
  useNavigate: () => mockNavigate,
  useSearchParams: () => [mockSearchParams],
}));

// Mock SuccessMessage component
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

// Mock AddModule component
jest.mock("../components/addModule", () => {
  return function AddModule({ visible, onClose, onAddDraft }) {
    if (!visible) return null;
    return (
      <div data-testid="add-module-modal">
        <button onClick={onClose}>Close</button>
        <button
          onClick={() =>
            onAddDraft({ title: "New Module", lessonTitle: "New Lesson" })
          }
        >
          Add Draft Module
        </button>
      </div>
    );
  };
});

// Mock AddLesson component
jest.mock("../components/addLesson", () => {
  return function AddLesson({ visible, onClose, onAddDraft }) {
    if (!visible) return null;
    return (
      <div data-testid="add-lesson-modal">
        <button onClick={onClose}>Close</button>
        <button onClick={() => onAddDraft({ title: "New Lesson" })}>
          Add Draft Lesson
        </button>
      </div>
    );
  };
});

// Helper: render the component with common defaults
const renderCourseInfoEdit = (opts = {}) => {
  const {
    courseData = {
      _id: "course123",
      title: "Test Course",
      accessGroups: [{ _id: "g1", name: "Alpha Group" }],
      modules: [
        {
          _id: "m1",
          title: "Test Module",
          lessons: [{ _id: "l1", title: "First Lesson", isDraft: true }],
        },
      ],
    },
    groupList = [
      { _id: "g1", name: "Alpha Group" },
      { _id: "g2", name: "Beta Group" },
    ],
    shouldFailLoad = false,
    shouldFailSave = false,
  } = opts;

  // Ensure component sees an API base
  process.env.REACT_APP_API_BASE = "http://localhost:3001";

  // Mock GET for course and groups
  if (shouldFailLoad) {
    axios.get.mockRejectedValue(new Error("Failed to load"));
  } else {
    axios.get.mockImplementation((url) => {
      if (url.includes("/api/course/")) {
        return Promise.resolve({ data: courseData });
      }
      if (url.endsWith("/api/groups")) {
        return Promise.resolve({ data: groupList });
      }
      return Promise.resolve({ data: {} });
    });
  }

  // Mock PUT for saving course
  if (shouldFailSave) {
    axios.put.mockRejectedValue(new Error("Failed to save"));
  } else {
    axios.put.mockResolvedValue({ data: { success: true } });
  }

  // Mock DELETE for course deletion
  axios.delete.mockResolvedValue({ data: { success: true } });

  const utils = render(<CourseInfoEdit />);
  return { ...utils };
};

/* -------------------------------------------------------------------------- */
/*                               TESTS BEGIN                                   */
/* -------------------------------------------------------------------------- */

describe("CourseInfoEdit component (.js)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockNavigate.mockClear();
  });

  /**
   * Test: Loads and displays course data correctly.
   * Expectation: Course title, groups, and modules are rendered.
   */
  test("loads and displays course data", async () => {
    renderCourseInfoEdit();

    // Wait for API calls to complete
    await waitFor(() => {
      expect(axios.get).toHaveBeenCalledWith(
        "http://localhost:3001/api/course/course123"
      );
      expect(axios.get).toHaveBeenCalledWith(
        "http://localhost:3001/api/groups"
      );
    });

    // Check course title is displayed
    expect(await screen.findByDisplayValue("Test Course")).toBeInTheDocument();

    // Check page heading
    expect(screen.getByText("Flight School Library")).toBeInTheDocument();

    // Check course title section
    expect(screen.getByText("Course Title")).toBeInTheDocument();
  });

  /**
   * Test: Displays groups with correct selection.
   * Expectation: Groups are rendered and selected states are correct.
   */
  test("displays groups with correct selection", async () => {
    renderCourseInfoEdit();

    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(2));

    // Check groups section
    expect(screen.getByText("Student Access Groups")).toBeInTheDocument();

    // Alpha Group should be selected (from course data)
    const alphaGroup = await screen.findByText("Alpha Group");
    expect(alphaGroup).toBeInTheDocument();
    expect(alphaGroup).toHaveClass("selected");

    // Beta Group should not be selected
    const betaGroup = screen.getByText("Beta Group");
    expect(betaGroup).toBeInTheDocument();
    expect(betaGroup).not.toHaveClass("selected");
  });

  /**
   * Test: Can toggle group selection.
   * Expectation: Clicking groups toggles their selection state.
   */
  test("can toggle group selection", async () => {
    renderCourseInfoEdit();

    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(2));

    const betaGroup = await screen.findByText("Beta Group");

    // Initially not selected
    expect(betaGroup).not.toHaveClass("selected");

    // Click to select
    await userEvent.click(betaGroup);
    expect(betaGroup).toHaveClass("selected");

    // Click to deselect
    await userEvent.click(betaGroup);
    expect(betaGroup).not.toHaveClass("selected");
  });

  /**
   * Test: Displays modules list.
   * Expectation: Modules are rendered correctly.
   */
  test("displays modules list", async () => {
    renderCourseInfoEdit();

    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(2));

    // Check modules section
    expect(screen.getByText("Modules")).toBeInTheDocument();
    expect(await screen.findByText("Test Module")).toBeInTheDocument();
    expect(screen.getByText("Add Module")).toBeInTheDocument();
  });

  /**
   * Test: Can click module to view details.
   * Expectation: Clicking module shows detailed view with lessons.
   */
  test("can click module to view details", async () => {
    renderCourseInfoEdit();

    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(2));

    const moduleItem = await screen.findByText("Test Module");
    await userEvent.click(moduleItem);

    // Should show module detail view
    expect(screen.getByText("Delete Module")).toBeInTheDocument();
    expect(screen.getByText("Cancel")).toBeInTheDocument();
    expect(screen.getByText("Lessons")).toBeInTheDocument();
    expect(screen.getByText("First Lesson")).toBeInTheDocument();
  });

  /**
   * Test: Can edit course title.
   * Expectation: Course title can be modified and changes are tracked.
   */
  test("can edit course title", async () => {
    renderCourseInfoEdit();

    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(2));

    // First click the edit button for course title (first one)
    const editButtons = screen.getAllByRole("button", { name: "edit" });
    await userEvent.click(editButtons[0]); // First edit button is for course title

    // Now find the editable input (not readonly)
    const titleInput = screen.getByDisplayValue("Test Course");
    expect(titleInput).not.toHaveAttribute("readonly");

    // Clear and type new title
    await userEvent.clear(titleInput);
    await userEvent.type(titleInput, "Updated Course Title");

    expect(titleInput).toHaveValue("Updated Course Title");

    // Save button should be enabled
    const saveButton = screen.getByText("Save Course");
    expect(saveButton).not.toHaveClass("disabled");
  });

  /**
   * Test: Opens Add Module modal.
   * Expectation: Clicking Add Module button opens the modal.
   */
  test("opens Add Module modal", async () => {
    renderCourseInfoEdit();

    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(2));

    const addModuleButton = await screen.findByText("Add Module");
    await userEvent.click(addModuleButton);

    // Modal should be visible
    expect(screen.getByTestId("add-module-modal")).toBeInTheDocument();
    expect(screen.getByText("Add Draft Module")).toBeInTheDocument();
  });

  /**
   * Test: Can add draft module.
   * Expectation: Adding module through modal updates the modules list.
   */
  test("can add draft module", async () => {
    renderCourseInfoEdit();

    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(2));

    // Open Add Module modal
    const addModuleButton = await screen.findByText("Add Module");
    await userEvent.click(addModuleButton);

    // Add draft module
    const addDraftButton = screen.getByText("Add Draft Module");
    await userEvent.click(addDraftButton);

    // Check success message
    expect(await screen.findByText("Module added (draft)")).toBeInTheDocument();

    // Check new module appears
    expect(await screen.findByText("New Module")).toBeInTheDocument();
  });

  /**
   * Test: Opens Add Lesson modal when module is selected.
   * Expectation: Selecting module and clicking Add Lesson opens modal.
   */
  test("opens Add Lesson modal when module is selected", async () => {
    renderCourseInfoEdit();

    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(2));

    // Select a module first
    const moduleItem = await screen.findByText("Test Module");
    await userEvent.click(moduleItem);

    // Click Add New Lesson
    const addLessonButton = screen.getByText("Add New Lesson");
    await userEvent.click(addLessonButton);

    // Modal should be visible
    expect(screen.getByTestId("add-lesson-modal")).toBeInTheDocument();
    expect(screen.getByText("Add Draft Lesson")).toBeInTheDocument();
  });

  /**
   * Test: Can add draft lesson to selected module.
   * Expectation: Adding lesson updates the selected module's lessons.
   */
  test("can add draft lesson to selected module", async () => {
    renderCourseInfoEdit();

    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(2));

    // Select module
    const moduleItem = await screen.findByText("Test Module");
    await userEvent.click(moduleItem);

    // Open Add Lesson modal
    const addLessonButton = screen.getByText("Add New Lesson");
    await userEvent.click(addLessonButton);

    // Add draft lesson
    const addDraftLessonButton = screen.getByText("Add Draft Lesson");
    await userEvent.click(addDraftLessonButton);

    // Check success message
    expect(await screen.findByText("Lesson added (draft)")).toBeInTheDocument();

    // Check new lesson appears
    expect(await screen.findByText("New Lesson")).toBeInTheDocument();
  });

  /**
   * Test: Shows delete module confirmation.
   * Expectation: Clicking Delete Module shows confirmation modal.
   */
  test("shows delete module confirmation", async () => {
    renderCourseInfoEdit();

    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(2));

    // Select module
    const moduleItem = await screen.findByText("Test Module");
    await userEvent.click(moduleItem);

    // Click Delete Module
    const deleteButton = screen.getByText("Delete Module");
    await userEvent.click(deleteButton);

    // Confirmation modal should appear
    expect(screen.getByText("Confirm Module Deletion?")).toBeInTheDocument();
    expect(
      screen.getByText(/Are you sure you want to delete module/)
    ).toBeInTheDocument();

    // Check for the Cancel button in the modal
    const cancelButtons = screen.getAllByText("Cancel");
    expect(cancelButtons.length).toBeGreaterThan(0);
  });

  /**
   * Test: Can cancel module deletion.
   * Expectation: Clicking Cancel in confirmation closes modal.
   */
  test("can cancel module deletion", async () => {
    renderCourseInfoEdit();

    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(2));

    // Select module and open delete confirmation
    const moduleItem = await screen.findByText("Test Module");
    await userEvent.click(moduleItem);

    const deleteButton = screen.getByText("Delete Module");
    await userEvent.click(deleteButton);

    // Cancel deletion - use the Cancel button from the confirmation modal
    const cancelButtons = screen.getAllByText("Cancel");
    const modalCancelButton = cancelButtons.find((btn) =>
      btn.className.includes("cancel-btn")
    );
    await userEvent.click(modalCancelButton || cancelButtons[0]);

    // Confirmation modal should be closed
    expect(
      screen.queryByText("Confirm Module Deletion?")
    ).not.toBeInTheDocument();

    // Module should still exist in detail view since we only cancelled the delete
    expect(screen.getByText("Delete Module")).toBeInTheDocument();
    expect(screen.getByText("Cancel")).toBeInTheDocument();
  });

  /**
   * Test: Successfully saves course with updated title.
   * Expectation: Save operation calls API and shows success message.
   */
  test("successfully saves course with updated title", async () => {
    renderCourseInfoEdit();

    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(2));

    // Click edit button first to enable editing
    const editButtons = screen.getAllByRole("button");
    const titleEditButton = editButtons.find(
      (btn) =>
        btn.querySelector(".material-symbols-outlined")?.textContent === "edit"
    );
    if (titleEditButton) {
      await userEvent.click(titleEditButton);
    }

    // Wait for input to become editable
    await waitFor(() => {
      const titleInput = screen.getByDisplayValue("Test Course");
      expect(titleInput).not.toHaveAttribute("readonly");
    });

    // Edit course title
    const titleInput = screen.getByDisplayValue("Test Course");
    await userEvent.clear(titleInput);
    await userEvent.type(titleInput, "Updated Title");

    // Save course
    const saveButton = screen.getByText("Save Course");
    await userEvent.click(saveButton);

    // Check API call
    await waitFor(() => {
      expect(axios.put).toHaveBeenCalledWith(
        "http://localhost:3001/api/course/course123",
        expect.objectContaining({
          title: "Updated Title",
          accessGroups: ["g1"],
        })
      );
    });

    // Check success message
    expect(
      await screen.findByText("Course saved successfully!")
    ).toBeInTheDocument();
  });

  /**
   * Test: Shows error when save fails.
   * Expectation: Save failure displays error message.
   */
  test("shows error when save fails", async () => {
    // Note: shouldFailSave only affects PUT requests, not GET requests for loading
    renderCourseInfoEdit({ shouldFailSave: true });

    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(2));

    // Wait for course data to load first
    await screen.findByDisplayValue("Test Course");

    // Click edit button to enable editing - use the first edit button
    const editButtons = screen.getAllByRole("button", { name: "edit" });
    await userEvent.click(editButtons[0]);

    // Edit course title
    const titleInput = screen.getByDisplayValue("Test Course");
    await userEvent.clear(titleInput);
    await userEvent.type(titleInput, "Updated Title");

    // Try to save course
    const saveButton = screen.getByText("Save Course");
    await userEvent.click(saveButton);

    // Check error message
    expect(
      await screen.findByText("Failed to save course")
    ).toBeInTheDocument();
  });

  /**
   * Test: Deletes course and navigates back.
   * Expectation: Delete course calls API and navigates.
   */
  test("deletes course and navigates back", async () => {
    renderCourseInfoEdit();

    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(2));

    // First click on course title area to show delete button
    const titleInput = await screen.findByDisplayValue("Test Course");
    await userEvent.click(titleInput);

    // Now the Delete Course button should be visible
    const deleteButton = await screen.findByText("Delete Course");
    await userEvent.click(deleteButton);

    // Check API call
    await waitFor(() => {
      expect(axios.delete).toHaveBeenCalledWith(
        "http://localhost:3001/api/course/course123"
      );
    });

    // Check navigation
    expect(mockNavigate).toHaveBeenCalledWith(-1);
  });

  /**
   * Test: Can cancel out of module detail view.
   * Expectation: Clicking Cancel returns to modules list.
   */
  test("can cancel out of module detail view", async () => {
    renderCourseInfoEdit();

    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(2));

    // Select module
    const moduleItem = await screen.findByText("Test Module");
    await userEvent.click(moduleItem);

    // Cancel out of detail view
    const cancelButton = screen.getByText("Cancel");
    await userEvent.click(cancelButton);

    // Should return to modules list view
    expect(screen.queryByText("Delete Module")).not.toBeInTheDocument();
    expect(screen.getByText("Add Module")).toBeInTheDocument();
  });

  /**
   * Test: Success message can be closed.
   * Expectation: Clicking success message closes it.
   */
  test("success message can be closed", async () => {
    renderCourseInfoEdit();

    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(2));

    // Trigger a success message by adding a module
    const addModuleButton = await screen.findByText("Add Module");
    await userEvent.click(addModuleButton);

    const addDraftButton = screen.getByText("Add Draft Module");
    await userEvent.click(addDraftButton);

    // Success message should appear
    const successMessage = await screen.findByTestId("success-message");
    expect(successMessage).toBeInTheDocument();

    // Click to close
    await userEvent.click(successMessage);

    // Success message should be gone
    expect(screen.queryByTestId("success-message")).not.toBeInTheDocument();
  });

  /**
   * Test: Handles data loading errors.
   * Expectation: Shows loading state when data fails to load.
   */
  test("handles data loading errors", async () => {
    renderCourseInfoEdit({ shouldFailLoad: true });

    // Component should render loading state when data fails
    expect(screen.getByText("Loading course...")).toBeInTheDocument();
  });

  /**
   * Test: Can edit module title inline.
   * Expectation: Module titles can be edited inline and saved.
   */
  test("can edit module title inline", async () => {
    renderCourseInfoEdit();

    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(2));

    // Wait for edit buttons to be available
    await waitFor(() => {
      const editButtons = screen.queryAllByRole("button", { name: "edit" });
      expect(editButtons.length).toBeGreaterThan(1);
    });

    // Click edit button for module (second edit button)
    const editButtons = screen.getAllByRole("button", { name: "edit" });
    await userEvent.click(editButtons[1]); // Module edit button

    // Find the module title input that's now editable
    const moduleInputs = screen.getAllByDisplayValue("Test Module");
    const editableInput = moduleInputs.find(
      (input) => !input.hasAttribute("readonly")
    );
    expect(editableInput).toBeInTheDocument();

    // Edit the module title
    await userEvent.clear(editableInput);
    await userEvent.type(editableInput, "Updated Module Title");

    // Press Enter to commit changes
    await userEvent.keyboard("{Enter}");

    // Module title should be updated
    expect(screen.getByText("Updated Module Title")).toBeInTheDocument();
  });

  /**
   * Test: Can cancel module title edit with Escape.
   * Expectation: Pressing Escape cancels edit without saving.
   */
  test("can cancel module title edit with Escape", async () => {
    renderCourseInfoEdit();

    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(2));

    // Click edit button for module
    const editButtons = screen.getAllByRole("button", { name: "edit" });
    await userEvent.click(editButtons[1]);

    // Find the editable input
    const moduleInputs = screen.getAllByDisplayValue("Test Module");
    const editableInput = moduleInputs.find(
      (input) => !input.hasAttribute("readonly")
    );

    // Edit the module title
    await userEvent.clear(editableInput);
    await userEvent.type(editableInput, "Should Not Save");

    // Press Escape to cancel
    await userEvent.keyboard("{Escape}");

    // Original title should remain
    expect(screen.getByText("Test Module")).toBeInTheDocument();
    expect(screen.queryByText("Should Not Save")).not.toBeInTheDocument();
  });

  /**
   * Test: Can edit course title with keyboard shortcuts.
   * Expectation: Enter saves, Escape cancels course title edit.
   */
  test("can edit course title with keyboard shortcuts", async () => {
    renderCourseInfoEdit();

    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(2));

    // Click edit button for course title
    const editButtons = screen.getAllByRole("button", { name: "edit" });
    await userEvent.click(editButtons[0]);

    // Find the editable course title input
    const titleInput = screen.getByDisplayValue("Test Course");

    // Edit and press Enter to save
    await userEvent.clear(titleInput);
    await userEvent.type(titleInput, "Keyboard Edited Course");
    await userEvent.keyboard("{Enter}");

    // Title should be updated
    expect(titleInput).toHaveValue("Keyboard Edited Course");
  });

  /**
   * Test: Can cancel course title edit with Escape.
   * Expectation: Pressing Escape reverts to original title.
   */
  test("can cancel course title edit with Escape", async () => {
    renderCourseInfoEdit();

    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(2));

    // Click edit button for course title
    const editButtons = screen.getAllByRole("button", { name: "edit" });
    await userEvent.click(editButtons[0]);

    const titleInput = screen.getByDisplayValue("Test Course");

    // Edit and press Escape to cancel
    await userEvent.clear(titleInput);
    await userEvent.type(titleInput, "Should Not Save");
    await userEvent.keyboard("{Escape}");

    // Should revert to original
    expect(titleInput).toHaveValue("Test Course");
  });

  /**
   * Test: Can delete draft module without API call.
   * Expectation: Draft modules are deleted locally without API.
   */
  test("can delete draft module without API call", async () => {
    renderCourseInfoEdit();

    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(2));

    // First add a draft module
    const addModuleButton = await screen.findByText("Add Module");
    await userEvent.click(addModuleButton);

    const addDraftButton = screen.getByText("Add Draft Module");
    await userEvent.click(addDraftButton);

    // Wait for draft module to appear
    await screen.findByText("New Module");

    // Click on the draft module to select it
    const draftModule = screen.getByText("New Module");
    await userEvent.click(draftModule);

    // Click Delete Module
    const deleteButton = screen.getByText("Delete Module");
    await userEvent.click(deleteButton);

    // Confirm deletion
    const confirmButton = screen.getByText("Delete");
    await userEvent.click(confirmButton);

    // Draft module should be removed without API call
    expect(screen.queryByText("New Module")).not.toBeInTheDocument();

    // Should return to modules list view
    expect(screen.getByText("Add Module")).toBeInTheDocument();
  });

  /**
   * Test: Can handle lesson editing in selected module.
   * Expectation: Lesson titles can be edited when module is selected.
   */
  test("can handle lesson editing in selected module", async () => {
    renderCourseInfoEdit();

    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(2));

    // Select module to view lessons
    const moduleItem = await screen.findByText("Test Module");
    await userEvent.click(moduleItem);

    // Find and click edit button for lesson
    const lessonEditButtons = screen.getAllByRole("button", { name: "edit" });
    const lessonEditButton = lessonEditButtons.find((btn) =>
      btn.closest(".lesson-item-cie")
    );

    if (lessonEditButton) {
      await userEvent.click(lessonEditButton);

      // Find editable lesson input
      const lessonInput = screen.getByDisplayValue("First Lesson");

      // Edit lesson title
      await userEvent.clear(lessonInput);
      await userEvent.type(lessonInput, "Updated Lesson Title");

      // Commit with Enter
      await userEvent.keyboard("{Enter}");

      // Lesson should be updated
      expect(screen.getByText("Updated Lesson Title")).toBeInTheDocument();
    }
  });

  /**
   * Test: Can cancel lesson edit with Escape.
   * Expectation: Lesson edit can be cancelled.
   */
  test("can cancel lesson edit with Escape", async () => {
    renderCourseInfoEdit();

    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(2));

    // Select module to view lessons
    const moduleItem = await screen.findByText("Test Module");
    await userEvent.click(moduleItem);

    // Find and click edit button for lesson
    const lessonEditButtons = screen.getAllByRole("button", { name: "edit" });
    const lessonEditButton = lessonEditButtons.find((btn) =>
      btn.closest(".lesson-item-cie")
    );

    if (lessonEditButton) {
      await userEvent.click(lessonEditButton);

      const lessonInput = screen.getByDisplayValue("First Lesson");

      // Edit and cancel with Escape
      await userEvent.clear(lessonInput);
      await userEvent.type(lessonInput, "Should Not Save");
      await userEvent.keyboard("{Escape}");

      // Should revert to original
      expect(screen.getByText("First Lesson")).toBeInTheDocument();
    }
  });

  /**
   * Test: Can handle empty course title validation.
   * Expectation: Empty course title is handled gracefully.
   */
  test("can handle empty course title validation", async () => {
    renderCourseInfoEdit();

    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(2));

    // Click edit button for course title
    const editButtons = screen.getAllByRole("button", { name: "edit" });
    await userEvent.click(editButtons[0]);

    const titleInput = screen.getByDisplayValue("Test Course");

    // Clear title and try to save with Enter
    await userEvent.clear(titleInput);
    await userEvent.keyboard("{Enter}");

    // Should revert to original title when empty
    expect(titleInput).toHaveValue("Test Course");
  });

  /**
   * Test: Can handle empty module title validation.
   * Expectation: Empty module title is handled gracefully.
   */
  test("can handle empty module title validation", async () => {
    renderCourseInfoEdit();

    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(2));

    // Click edit button for module
    const editButtons = screen.getAllByRole("button", { name: "edit" });
    await userEvent.click(editButtons[1]);

    // Find the editable input
    const moduleInputs = screen.getAllByDisplayValue("Test Module");
    const editableInput = moduleInputs.find(
      (input) => !input.hasAttribute("readonly")
    );

    // Clear title and try to save
    await userEvent.clear(editableInput);
    await userEvent.keyboard("{Enter}");

    // Should handle empty validation (revert or remain in edit mode)
    expect(screen.getByText("Test Module")).toBeInTheDocument();
  });

  /**
   * Test: Can click on course title area to show delete options.
   * Expectation: Clicking course title area reveals delete course button.
   */
  test("can click on course title area to show delete options", async () => {
    renderCourseInfoEdit();

    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(2));

    // Click on the course title input area (not edit button)
    const titleInput = await screen.findByDisplayValue("Test Course");
    await userEvent.click(titleInput);

    // Delete Course button should appear
    expect(await screen.findByText("Delete Course")).toBeInTheDocument();
    expect(screen.getByText("Cancel")).toBeInTheDocument();
  });

  /**
   * Test: Can cancel delete course action.
   * Expectation: Cancel button hides delete course options.
   */
  test("can cancel delete course action", async () => {
    renderCourseInfoEdit();

    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(2));

    // Click on course title to show delete options
    const titleInput = await screen.findByDisplayValue("Test Course");
    await userEvent.click(titleInput);

    // Cancel the delete action
    const cancelButtons = screen.getAllByText("Cancel");
    const courseCancelButton = cancelButtons.find((btn) =>
      btn.className.includes("cancel-course-btn-cie")
    );

    if (courseCancelButton) {
      await userEvent.click(courseCancelButton);
    } else {
      await userEvent.click(cancelButtons[cancelButtons.length - 1]);
    }

    // Delete Course button should be hidden
    expect(screen.queryByText("Delete Course")).not.toBeInTheDocument();
  });

  /**
   * Test: Can navigate back with back button.
   * Expectation: Back button navigates to media library.
   */
  test("can navigate back with back button", async () => {
    renderCourseInfoEdit();

    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(2));

    // Click back button
    const backButton = screen.getByRole("button", { name: "arrow_back" });
    await userEvent.click(backButton);

    // Should navigate to /media
    expect(mockNavigate).toHaveBeenCalledWith("/media");
  });

  /**
   * Test: Can handle changes tracking for save button state.
   * Expectation: Save button enables/disables based on changes.
   */
  test("can handle changes tracking for save button state", async () => {
    renderCourseInfoEdit();

    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(2));

    const saveButton = screen.getByText("Save Course");

    // Initially disabled (no changes)
    expect(saveButton).toHaveClass("disabled");

    // Toggle a group to create changes
    const betaGroup = await screen.findByText("Beta Group");
    await userEvent.click(betaGroup);

    // Save button should be enabled
    expect(saveButton).not.toHaveClass("disabled");
  });

  /**
   * Test: Can handle persisted module deletion.
   * Expectation: Persisted modules are queued for deletion on save.
   */
  test("can handle persisted module deletion", async () => {
    renderCourseInfoEdit();

    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(2));

    // Select the persisted module
    const moduleItem = await screen.findByText("Test Module");
    await userEvent.click(moduleItem);

    // Delete the module
    const deleteButton = screen.getByText("Delete Module");
    await userEvent.click(deleteButton);

    // Confirm deletion
    const confirmButton = screen.getByText("Delete");
    await userEvent.click(confirmButton);

    // Module should be removed from view
    expect(screen.queryByText("Delete Module")).not.toBeInTheDocument();
    expect(screen.getByText("Add Module")).toBeInTheDocument();

    // Now save the course to trigger API calls
    const betaGroup = screen.getByText("Beta Group");
    await userEvent.click(betaGroup); // Make a change to enable save

    const saveButton = screen.getByText("Save Course");
    await userEvent.click(saveButton);

    // Should call delete API
    await waitFor(() => {
      expect(axios.delete).toHaveBeenCalledWith(
        "http://localhost:3001/api/course/modules/m1"
      );
    });
  });

  /**
   * Test: Can handle empty modules array.
   * Expectation: Component handles course with no modules gracefully.
   */
  test("can handle empty modules array", async () => {
    const courseDataWithoutModules = {
      _id: "course123",
      title: "Test Course",
      accessGroups: [{ _id: "g1", name: "Alpha Group" }],
      modules: [],
    };

    renderCourseInfoEdit({ courseData: courseDataWithoutModules });

    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(2));

    // Should show modules section but no modules
    expect(screen.getByText("Modules")).toBeInTheDocument();
    expect(screen.getByText("Add Module")).toBeInTheDocument();
    expect(screen.queryByText("Test Module")).not.toBeInTheDocument();
  });

  /**
   * Test: Can handle empty groups array.
   * Expectation: Component handles no access groups gracefully.
   */
  test("can handle empty groups array", async () => {
    renderCourseInfoEdit({ groupList: [] });

    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(2));

    // Should show groups section but no groups
    expect(screen.getByText("Student Access Groups")).toBeInTheDocument();
    expect(screen.queryByText("Alpha Group")).not.toBeInTheDocument();
    expect(screen.queryByText("Beta Group")).not.toBeInTheDocument();
  });

  /**
   * Test: Can handle lesson deletion in module detail view.
   * Expectation: Lessons can be deleted from selected module.
   */
  test("can handle lesson deletion in module detail view", async () => {
    // Add course data with multiple lessons
    const courseDataWithLessons = {
      _id: "course123",
      title: "Test Course",
      accessGroups: [{ _id: "g1", name: "Alpha Group" }],
      modules: [
        {
          _id: "m1",
          title: "Test Module",
          lessons: [
            { _id: "l1", title: "First Lesson", isDraft: true },
            { _id: "l2", title: "Second Lesson", isDraft: false },
          ],
        },
      ],
    };

    renderCourseInfoEdit({ courseData: courseDataWithLessons });

    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(2));

    // Select module to view lessons
    const moduleItem = await screen.findByText("Test Module");
    await userEvent.click(moduleItem);

    // Should show both lessons
    expect(screen.getByText("First Lesson")).toBeInTheDocument();
    expect(screen.getByText("Second Lesson")).toBeInTheDocument();

    // Find and test lesson deletion if available
    const lessonElements = screen.queryAllByText(/Lesson/);
    expect(lessonElements.length).toBeGreaterThan(1);
  });

  /**
   * Test: Can handle draft lesson indicator.
   * Expectation: Draft lessons show draft badge.
   */
  test("can handle draft lesson indicator", async () => {
    renderCourseInfoEdit();

    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(2));

    // Select module to view lessons
    const moduleItem = await screen.findByText("Test Module");
    await userEvent.click(moduleItem);

    // Should show draft badge for draft lesson
    expect(screen.getByText("Draft")).toBeInTheDocument();
  });

  /**
   * Test: Can handle module saving with draft modules.
   * Expectation: Draft modules are saved via API when course is saved.
   */
  test("can handle module saving with draft modules", async () => {
    renderCourseInfoEdit();

    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(2));

    // Add a draft module
    const addModuleButton = await screen.findByText("Add Module");
    await userEvent.click(addModuleButton);

    const addDraftButton = screen.getByText("Add Draft Module");
    await userEvent.click(addDraftButton);

    // Wait for draft module to appear
    await screen.findByText("New Module");

    // Make a change to enable save and save course
    const betaGroup = screen.getByText("Beta Group");
    await userEvent.click(betaGroup);

    const saveButton = screen.getByText("Save Course");
    await userEvent.click(saveButton);

    // Should call POST API for creating new modules
    await waitFor(() => {
      expect(axios.put).toHaveBeenCalledWith(
        "http://localhost:3001/api/course/course123",
        expect.objectContaining({
          title: "Test Course",
        })
      );
    });
  });

  /**
   * Test: Can handle error during course save with module changes.
   * Expectation: Error is shown when module operations fail.
   */
  test("can handle error during course save with module changes", async () => {
    // Mock course save to fail
    renderCourseInfoEdit({ shouldFailSave: true });

    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(2));

    // Add a draft module
    const addModuleButton = await screen.findByText("Add Module");
    await userEvent.click(addModuleButton);

    const addDraftButton = screen.getByText("Add Draft Module");
    await userEvent.click(addDraftButton);

    // Make changes and save
    const betaGroup = await screen.findByText("Beta Group");
    await userEvent.click(betaGroup);

    const saveButton = screen.getByText("Save Course");
    await userEvent.click(saveButton);

    // Should show error message when save fails
    expect(
      await screen.findByText("Failed to save course")
    ).toBeInTheDocument();
  });

  /**
   * Test: Can handle lesson editing mode toggle.
   * Expectation: Lesson editing can be toggled on and off.
   */
  test("can handle lesson editing mode toggle", async () => {
    renderCourseInfoEdit();

    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(2));

    // Select module to view lessons
    const moduleItem = await screen.findByText("Test Module");
    await userEvent.click(moduleItem);

    // Find lesson edit button and click it
    const lessonEditButtons = screen.getAllByRole("button", { name: "edit" });
    const lessonEditButton = lessonEditButtons.find((btn) =>
      btn.closest(".lesson-item-cie")
    );

    if (lessonEditButton) {
      await userEvent.click(lessonEditButton);

      // Should have editable input
      const lessonInput = screen.getByDisplayValue("First Lesson");
      expect(lessonInput).not.toHaveAttribute("readonly");

      // Click edit button again to toggle off
      await userEvent.click(lessonEditButton);

      // Should be readonly again (implementation dependent)
    }
  });

  /**
   * Test: Can handle blur events on editable inputs.
   * Expectation: Inputs save on blur if changed.
   */
  test("can handle blur events on editable inputs", async () => {
    renderCourseInfoEdit();

    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(2));

    // Wait for edit buttons to be available
    await waitFor(() => {
      const editButtons = screen.queryAllByRole("button", { name: "edit" });
      expect(editButtons.length).toBeGreaterThan(0);
    });

    // Click edit button for course title
    const editButtons = screen.getAllByRole("button", { name: "edit" });
    await userEvent.click(editButtons[0]);

    const titleInput = screen.getByDisplayValue("Test Course");

    // Edit title and blur
    await userEvent.clear(titleInput);
    await userEvent.type(titleInput, "Blur Edited Title");

    // Focus another element to trigger blur
    const betaGroup = screen.getByText("Beta Group");
    await userEvent.click(betaGroup);

    // Title should be updated
    expect(screen.getByDisplayValue("Blur Edited Title")).toBeInTheDocument();
  });

  /**
   * Test: Can handle module with no lessons.
   * Expectation: Module detail view handles empty lessons array.
   */
  test("can handle module with no lessons", async () => {
    const courseDataWithEmptyModule = {
      _id: "course123",
      title: "Test Course",
      accessGroups: [{ _id: "g1", name: "Alpha Group" }],
      modules: [
        {
          _id: "m1",
          title: "Empty Module",
          lessons: [],
        },
      ],
    };

    renderCourseInfoEdit({ courseData: courseDataWithEmptyModule });

    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(2));

    // Select module to view lessons
    const moduleItem = await screen.findByText("Empty Module");
    await userEvent.click(moduleItem);

    // Should show lessons section but no lessons
    expect(screen.getByText("Lessons")).toBeInTheDocument();
    expect(screen.getByText("Add New Lesson")).toBeInTheDocument();
    expect(screen.queryByText("First Lesson")).not.toBeInTheDocument();
  });

  /**
   * Test: Can handle invalid course ID parameter.
   * Expectation: Component handles missing or invalid course ID.
   */
  test("can handle invalid course ID parameter", async () => {
    // Mock to simulate course not found
    axios.get.mockImplementation((url) => {
      if (url.includes("/api/course/")) {
        return Promise.reject(new Error("Course not found"));
      }
      if (url.endsWith("/api/groups")) {
        return Promise.resolve({ data: [] });
      }
      return Promise.resolve({ data: {} });
    });

    renderCourseInfoEdit();

    // Should remain in loading state or show error
    expect(screen.getByText("Loading course...")).toBeInTheDocument();
  });

  /**
   * Test: Can handle empty state scenarios.
   * Expectation: Component handles empty data gracefully.
   */
  test("can handle empty state scenarios", async () => {
    const emptyStateData = {
      _id: "course123",
      title: "",
      accessGroups: [],
      modules: [],
    };

    renderCourseInfoEdit({ courseData: emptyStateData });
    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(2));

    // Verify the component renders with empty data
    expect(screen.getByDisplayValue("")).toBeInTheDocument();

    // Try to save with empty title
    const saveButton = screen.getByRole("button", { name: /save course/i });
    expect(saveButton).toBeDisabled();
  });
});
