import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import NotesEditor from "../components/notesEditor";

describe("NotesEditor", () => {
  const mockOnSave = jest.fn();

  beforeEach(() => {
    mockOnSave.mockClear();
  });

  it("renders with placeholder text", () => {
    render(<NotesEditor />);
    expect(screen.getByText("Click edit to add notes...")).toBeInTheDocument();
  });

  it("renders with initial notes", () => {
    render(<NotesEditor initialNotes="Initial note content" />);
    expect(screen.getByText("Initial note content")).toBeInTheDocument();
  });

  it("enters edit mode when edit button clicked", async () => {
    render(<NotesEditor />);
    const editButton = screen.getByRole("button");
    await userEvent.click(editButton);
    expect(screen.getByRole("textbox")).toBeInTheDocument();
  });

  it("enters edit mode when display area clicked", async () => {
    render(<NotesEditor />);
    const displayArea = screen.getByText("Click edit to add notes...");
    await userEvent.click(displayArea);
    expect(screen.getByRole("textbox")).toBeInTheDocument();
  });

  it("shows save and cancel buttons in edit mode", async () => {
    render(<NotesEditor />);
    const editButton = screen.getByRole("button");
    await userEvent.click(editButton);
    
    expect(screen.getByText("Save")).toBeInTheDocument();
    expect(screen.getByText("Cancel")).toBeInTheDocument();
  });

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

  it("cancels edit on Escape key", async () => {
    render(<NotesEditor initialNotes="Original content" />);
    const editButton = screen.getByRole("button");
    await userEvent.click(editButton);
    
    const textarea = screen.getByRole("textbox");
    await userEvent.type(textarea, "Changed content");
    await userEvent.keyboard("{Escape}");
    
    expect(screen.getByText("Original content")).toBeInTheDocument();
  });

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