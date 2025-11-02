/**
 * @file uploadLessonInText.test.js
 *
 * End-to-end style unit tests for the UploadLessonInText component.
 * Focus: lesson content upload functionality, including image upload, text editing,
 * content management, and drag-and-drop reordering.
 *
 * Key patterns:
 * - Mock file upload operations and URL.createObjectURL.
 * - Test component props and callback functions.
 * - Test drag-and-drop functionality and user interactions.
 * - Use Testing Library queries that reflect user behavior.
 */

import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import UploadLessonInText from "../components/uploadLessonInText";

// Mock URL.createObjectURL for file upload tests
global.URL.createObjectURL = jest.fn(() => "mock-file-url");
global.URL.revokeObjectURL = jest.fn();

// Helper: render the component with common defaults
const renderUploadLessonInText = (props = {}) => {
  const defaultProps = {
    onUploadImage: jest.fn(),
    onAddContext: jest.fn(),
    disabled: false,
    showTextInput: false,
    textValue: "",
    onTextChange: jest.fn(),
    onTextSave: jest.fn(),
    onTextCancel: jest.fn(),
    savedItems: [],
    onDeleteSavedItem: jest.fn(),
    onReorderSavedItems: jest.fn(),
    ...props,
  };

  const utils = render(<UploadLessonInText {...defaultProps} />);

  return { ...utils, props: defaultProps };
};

// Tests for UploadLessonInText component

describe("UploadLessonInText component (.js)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    // Reset URL mocks
    global.URL.createObjectURL.mockClear();
    global.URL.revokeObjectURL.mockClear();
  });

  // Test: Renders default upload options
  test("renders default upload options", () => {
    renderUploadLessonInText();

    // Check upload options are visible
    expect(screen.getByText("Upload Image")).toBeInTheDocument();
    expect(screen.getByText("Add Context")).toBeInTheDocument();
    expect(screen.getByText("/")).toBeInTheDocument(); // divider
    expect(
      screen.getByRole("button", { name: /Upload Image/ })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Add Context/ })
    ).toBeInTheDocument();
  });

  // Test: Upload image button triggers file input
  test("upload image button triggers file input", async () => {
    renderUploadLessonInText();

    const uploadButton = screen.getByRole("button", { name: /Upload Image/ });
    const fileInput = document.querySelector('input[type="file"]');

    // Mock file input click
    const clickSpy = jest
      .spyOn(fileInput, "click")
      .mockImplementation(() => {});

    await userEvent.click(uploadButton);

    expect(clickSpy).toHaveBeenCalled();

    clickSpy.mockRestore();
  });

  // Test: File selection triggers onUploadImage callback
  test("file selection triggers onUploadImage callback", async () => {
    global.URL.createObjectURL = jest.fn().mockReturnValue("mock-file-url");
    const { props } = renderUploadLessonInText();

    // Create a mock file
    const file = new File(["test image"], "test.jpg", { type: "image/jpeg" });
    const fileInput = document.querySelector('input[type="file"]');

    // Simulate file selection
    await userEvent.upload(fileInput, file);

    expect(global.URL.createObjectURL).toHaveBeenCalledWith(file);
    expect(props.onUploadImage).toHaveBeenCalledWith(file, "mock-file-url");

    // Check that input value is cleared
    expect(fileInput.value).toBe("");
  });

  // Test: Add context button triggers onAddContext callback
  test("add context button triggers text input mode", async () => {
    const { props } = renderUploadLessonInText();

    const addContextButton = screen.getByRole("button", {
      name: /Add Context/,
    });
    await userEvent.click(addContextButton);

    expect(props.onAddContext).toHaveBeenCalled();
  });

  // Test: Text input mode renders correctly
  test("displays text input mode when showTextInput is true", () => {
    renderUploadLessonInText({
      showTextInput: true,
      textValue: "Sample text content",
    });

    // Check text input elements
    expect(
      screen.getByPlaceholderText("Add your context here...")
    ).toBeInTheDocument();
    expect(screen.getByDisplayValue("Sample text content")).toBeInTheDocument();
    expect(screen.getByText("Save")).toBeInTheDocument();
    expect(screen.getByText("Cancel")).toBeInTheDocument();

    // Upload image option should not be visible in text input mode
    expect(screen.queryByText("Upload Image")).not.toBeInTheDocument();
  });

  // Test: Text input changes trigger onTextChange callback
  test("text input changes trigger onTextChange callback", async () => {
    const { props } = renderUploadLessonInText({
      showTextInput: true,
      textValue: "",
    });

    const textarea = screen.getByPlaceholderText("Add your context here...");
    await userEvent.type(textarea, "Hello");

    // onTextChange should be called for each character typed
    expect(props.onTextChange).toHaveBeenCalled();
    expect(props.onTextChange.mock.calls.length).toBe(5);

    const calls = props.onTextChange.mock.calls.map((call) => call[0]);
    expect(calls).toContain("H");
    expect(calls).toContain("e");
    expect(calls).toContain("l");
    expect(calls).toContain("o");

    expect(calls[calls.length - 1]).toBe("o");
  });

  // Test: Save button enabled/disabled state based on text input
  test("save button is disabled when text is empty", () => {
    renderUploadLessonInText({
      showTextInput: true,
      textValue: "",
    });

    const saveButton = screen.getByText("Save");
    expect(saveButton).toBeDisabled();
  });

  test("save button is enabled when text exists", () => {
    renderUploadLessonInText({
      showTextInput: true,
      textValue: "Some text",
    });

    const saveButton = screen.getByText("Save");
    expect(saveButton).not.toBeDisabled();
  });

  // Test: Save button triggers onTextSave callback
  test("save button triggers onTextSave callback", async () => {
    const { props } = renderUploadLessonInText({
      showTextInput: true,
      textValue: "Some text content",
    });

    const saveButton = screen.getByRole("button", { name: /Save/ });
    await userEvent.click(saveButton);

    expect(props.onTextSave).toHaveBeenCalled();
  });

  // Test: Cancel button triggers onTextCancel callback
  test("cancel button triggers onTextCancel callback", async () => {
    const { props } = renderUploadLessonInText({
      showTextInput: true,
      textValue: "Some text content",
    });

    const cancelButton = screen.getByRole("button", { name: /Cancel/ });
    await userEvent.click(cancelButton);

    expect(props.onTextCancel).toHaveBeenCalled();
  });

  // Test: Displays saved text items correctly
  test("displays saved text items correctly", () => {
    const savedItems = [
      { type: "text", content: "This is a text item" },
      { type: "text", content: "Another text item" },
    ];

    renderUploadLessonInText({ savedItems });

    expect(screen.getByText("This is a text item")).toBeInTheDocument();
    expect(screen.getByText("Another text item")).toBeInTheDocument();
  });

  test("displays saved image items correctly", () => {
    const savedItems = [
      {
        type: "image",
        imageUrl: "test-image-url.jpg",
        content: "Test image caption",
      },
    ];

    renderUploadLessonInText({ savedItems });

    const image = screen.getByAltText("Test image caption");
    expect(image).toBeInTheDocument();
    expect(image).toHaveAttribute("src", "test-image-url.jpg");
  });

  // handles image loading errors
  test("handles image loading errors", () => {
    const savedItems = [
      {
        type: "image",
        imageUrl: "broken-image-url.jpg",
        content: "Broken image",
      },
    ];

    renderUploadLessonInText({ savedItems });

    const image = screen.getByAltText("Broken image");

    // Simulate image error
    image.dispatchEvent(new Event("error"));

    expect(image.src).toBe(
      "https://via.placeholder.com/200?text=Image+Unavailable"
    );
  });

 // Test: Delete button removes saved items
  test("delete button removes saved items", async () => {
    const savedItems = [
      { type: "text", content: "First item" },
      { type: "text", content: "Second item" },
    ];
    const { props } = renderUploadLessonInText({ savedItems });

    // Find delete buttons by their container class
    const deleteButtons = document.querySelectorAll(
      ".saved-content-delete-btn"
    );
    expect(deleteButtons).toHaveLength(2);

    // Click first delete button
    await userEvent.click(deleteButtons[0]);

    expect(props.onDeleteSavedItem).toHaveBeenCalledWith(0);
  });

  // drag and drop functionality works
  test("drag and drop functionality works", () => {
    const savedItems = [
      { type: "text", content: "First item" },
      { type: "text", content: "Second item" },
      { type: "text", content: "Third item" },
    ];
    const { props } = renderUploadLessonInText({ savedItems });

    const draggableItems = document.querySelectorAll(".saved-content-row");
    expect(draggableItems).toHaveLength(3);

    // Simulate drag start on first item
    const dragStartEvent = new Event("dragstart", { bubbles: true });
    dragStartEvent.dataTransfer = {
      setData: jest.fn(),
      effectAllowed: "",
    };
    draggableItems[0].dispatchEvent(dragStartEvent);

    expect(dragStartEvent.dataTransfer.setData).toHaveBeenCalledWith(
      "text/plain",
      "0"
    );

    // Simulate drop on third item (index 2)
    const dropEvent = new Event("drop", { bubbles: true });
    dropEvent.dataTransfer = {
      getData: jest.fn(() => "0"),
    };
    dropEvent.preventDefault = jest.fn();
    draggableItems[2].dispatchEvent(dropEvent);

    expect(props.onReorderSavedItems).toHaveBeenCalledWith(0, 2);
  });

  // drag visual feedback works correctly
  test("drag visual feedback works correctly", () => {
    const savedItems = [{ type: "text", content: "Draggable item" }];
    renderUploadLessonInText({ savedItems });

    const draggableItem = document.querySelector(".saved-content-row");

    // Simulate drag start
    const dragStartEvent = new Event("dragstart", { bubbles: true });
    dragStartEvent.dataTransfer = {
      setData: jest.fn(),
      effectAllowed: "",
    };
    draggableItem.dispatchEvent(dragStartEvent);

    expect(draggableItem).toHaveClass("dragging");

    // Simulate drag end
    const dragEndEvent = new Event("dragend", { bubbles: true });
    draggableItem.dispatchEvent(dragEndEvent);

    expect(draggableItem).not.toHaveClass("dragging");
  });

  // Test: Disabled state disables buttons
  test("disabled state disables buttons", () => {
    renderUploadLessonInText({ disabled: true });

    const uploadButton = screen.getByRole("button", { name: /Upload Image/ });
    const addContextButton = screen.getByRole("button", {
      name: /Add Context/,
    });

    expect(uploadButton).toBeDisabled();
    expect(addContextButton).toBeDisabled();
    expect(uploadButton).toHaveClass("disabled");
    expect(addContextButton).toHaveClass("disabled");
  });

  // Test: Disabled buttons don't trigger callbacks
  test("disabled buttons don't trigger callbacks", async () => {
    const { props } = renderUploadLessonInText({ disabled: true });

    const uploadButton = screen.getByRole("button", { name: /Upload Image/ });
    const addContextButton = screen.getByRole("button", {
      name: /Add Context/,
    });

    await userEvent.click(uploadButton);
    await userEvent.click(addContextButton);

    expect(props.onUploadImage).not.toHaveBeenCalled();
    expect(props.onAddContext).not.toHaveBeenCalled();
  });

  // Test: handles empty saved items array
  test("handles empty saved items array", () => {
    renderUploadLessonInText({ savedItems: [] });

    // Should not have any saved content rows
    expect(document.querySelectorAll(".saved-content-row")).toHaveLength(0);

    // Should still show upload options
    expect(screen.getByText("Upload Image")).toBeInTheDocument();
    expect(screen.getByText("Add Context")).toBeInTheDocument();
  });

  // Test: handles mixed content types
  test("handles mixed content types", () => {
    const savedItems = [
      { type: "text", content: "Text content" },
      { type: "image", imageUrl: "image.jpg", content: "Image caption" },
      { type: "text", content: "More text content" },
    ];

    renderUploadLessonInText({ savedItems });

    expect(screen.getByText("Text content")).toBeInTheDocument();
    expect(screen.getByText("More text content")).toBeInTheDocument();
    expect(screen.getByAltText("Image caption")).toBeInTheDocument();
    expect(document.querySelectorAll(".saved-content-row")).toHaveLength(3);
  });

  //  has proper accessibility features
  test("has proper accessibility features", () => {
    renderUploadLessonInText({
      showTextInput: true,
      textValue: "Test content",
    });

    const textarea = screen.getByPlaceholderText("Add your context here...");
    expect(textarea).toHaveFocus();

    // Check that buttons have appropriate text content for screen readers
    expect(screen.getByRole("button", { name: /Save/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Cancel/ })).toBeInTheDocument();
  });

  // file input accepts only images
  test("file input accepts only images", () => {
    renderUploadLessonInText();

    const fileInput = document.querySelector('input[type="file"]');
    expect(fileInput).toHaveAttribute("accept", "image/*");
    expect(fileInput).toHaveStyle("display: none");
  });

  //  handles undefined callbacks gracefully
  test("handles undefined callbacks gracefully", async () => {
    // Render with undefined callbacks
    render(
      <UploadLessonInText
        savedItems={[{ type: "text", content: "Test item" }]}
      />
    );

    // Should not crash when clicking delete without onDeleteSavedItem
    const deleteButton = document.querySelector(".saved-content-delete-btn");
    await userEvent.click(deleteButton);

    // Component should still be rendered
    expect(screen.getByText("Test item")).toBeInTheDocument();
  });

  // drag over event works correctly
  test("drag over event works correctly", () => {
    const savedItems = [{ type: "text", content: "Draggable item" }];
    renderUploadLessonInText({ savedItems });

    const draggableItem = document.querySelector(".saved-content-row");

    // Create mock event with dataTransfer
    const dragOverEvent = new Event("dragover", { bubbles: true });
    dragOverEvent.dataTransfer = { dropEffect: "" };
    dragOverEvent.preventDefault = jest.fn();

    draggableItem.dispatchEvent(dragOverEvent);

    expect(dragOverEvent.preventDefault).toHaveBeenCalled();
    expect(dragOverEvent.dataTransfer.dropEffect).toBe("move");
  });
});
