import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import NotesEditor from "../components/notesEditor";

describe("NotesEditor", () => {
  const mockOnSave = jest.fn();
// Clear mock before each test
  beforeEach(() => {
    mockOnSave.mockClear();
  });
// Test: renders with placeholder text
  it("renders with placeholder text", () => {
    render(<NotesEditor />);
    expect(screen.getByText("Click edit to add notes...")).toBeInTheDocument();
  });
// Test: renders with initial notes
  it("renders with initial notes", () => {
    render(<NotesEditor initialNotes="Initial note content" />);
    expect(screen.getByText("Initial note content")).toBeInTheDocument();
  });
// Test: enters edit mode
  it("enters edit mode when edit button clicked", async () => {
    render(<NotesEditor />);
    const editButton = screen.getByRole("button");
    await userEvent.click(editButton);
    expect(screen.getByRole("textbox")).toBeInTheDocument();
  });
// Test: enters edit mode on display area click
  it("enters edit mode when display area clicked", async () => {
    render(<NotesEditor />);
    const displayArea = screen.getByText("Click edit to add notes...");
    await userEvent.click(displayArea);
    expect(screen.getByRole("textbox")).toBeInTheDocument();
  });
// Test: shows save and cancel buttons in edit mode
  it("shows save and cancel buttons in edit mode", async () => {
    render(<NotesEditor />);
    const editButton = screen.getByRole("button");
    await userEvent.click(editButton);

    expect(screen.getByText("Save")).toBeInTheDocument();
    expect(screen.getByText("Cancel")).toBeInTheDocument();
  });
// Test: saves content on save button click
  it("saves content when save button clicked", async () => {
    render(<NotesEditor onSave={mockOnSave} />);
    const editButton = screen.getByRole("button");
    await userEvent.click(editButton);

    const textarea = screen.getByRole("textbox");
    await userEvent.type(textarea, "New note content");

    const saveButton = screen.getByText("Save");
    await userEvent.click(saveButton);

    expect(mockOnSave).toHaveBeenCalledWith("New note content");
  });
// Test: cancels edit on cancel button click
  it("cancels edit when cancel button clicked", async () => {
    render(<NotesEditor initialNotes="Original content" />);
    const editButton = screen.getByRole("button");
    await userEvent.click(editButton);

    const textarea = screen.getByRole("textbox");
    await userEvent.clear(textarea);
    await userEvent.type(textarea, "Changed content");

    const cancelButton = screen.getByText("Cancel");
    await userEvent.click(cancelButton);

    expect(screen.getByText("Original content")).toBeInTheDocument();
  });
// Test: cancels edit on Escape key
  it("cancels edit on Escape key", async () => {
    render(<NotesEditor initialNotes="Original content" />);
    const editButton = screen.getByRole("button");
    await userEvent.click(editButton);

    const textarea = screen.getByRole("textbox");
    await userEvent.type(textarea, "Changed content");
    await userEvent.keyboard("{Escape}");

    expect(screen.getByText("Original content")).toBeInTheDocument();
  });
// Test: saves on Ctrl+Enter
  it("saves on Ctrl+Enter", async () => {
    render(<NotesEditor onSave={mockOnSave} />);
    const editButton = screen.getByRole("button");
    await userEvent.click(editButton);

    const textarea = screen.getByRole("textbox");
    await userEvent.type(textarea, "New content");
    await userEvent.keyboard("{Control>}{Enter}{/Control}");

    expect(mockOnSave).toHaveBeenCalledWith("New content");
  });
});
