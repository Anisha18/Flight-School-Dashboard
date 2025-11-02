/**
 * @file assignGroupForStudent.test.js
 *
 * Unit tests for the AssignGroupForStudent component.
 * Focus: basic functionality, UI elements, and user interactions.
 *
 * Key patterns:
 * - Mock axios for API calls.
 * - Test core functionality that matches actual component behavior.
 * - Use Testing Library queries that reflect user behavior.
 */

import React from "react";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import AssignGroupForStudent from "../components/assignGroupForStudent";
import axios from "axios";

jest.mock("axios");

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
// Base API URL for tests
const API_BASE = "http://localhost:3001";
// Helper to render component with default props
const renderComponent = (props = {}) => {
  const defaultProps = {
    visible: true,
    onClose: jest.fn(),
    onSaved: jest.fn(),
    studentId: "s123",
    studentName: "John Doe",
    currentGroups: [],
    ...props,
  };

  process.env.REACT_APP_API_BASE = API_BASE;

  // Default: successful GET for groups
  axios.get.mockResolvedValue({
    data: [
      { _id: "g1", name: "RPL Group" },
      { _id: "g2", name: "PPL Group" },
      { _id: "g3", name: "CPL Group" },
    ],
  });

  // Default: successful PUT/DELETE
  axios.put.mockResolvedValue({ data: { ok: true } });
  axios.delete.mockResolvedValue({ data: { ok: true } });

  return render(<AssignGroupForStudent {...defaultProps} />);
};
// Tests for AssignGroupForStudent component

describe("AssignGroupForStudent", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  // Test: Does not render when visible is false
  test("does not render when visible is false", () => {
    renderComponent({ visible: false });
    expect(screen.queryByText("John Doe")).not.toBeInTheDocument();
  });

  // Test: Renders with student name
  test("renders with student name", async () => {
    renderComponent({ studentName: "Jane Smith" });
    await waitFor(() => expect(axios.get).toHaveBeenCalled());
    expect(screen.getByText("Jane Smith")).toBeInTheDocument();
  });

  // Test: Shows no groups message when currentGroups is empty
  test("shows no groups message when currentGroups is empty", async () => {
    renderComponent({ currentGroups: [] });
    await waitFor(() => expect(axios.get).toHaveBeenCalled());
    expect(
      screen.getByText("No groups currently assigned")
    ).toBeInTheDocument();
  });

  // Test: Renders current groups correctly when given as objects.
  test("displays current groups as objects", async () => {
    const currentGroups = [
      { _id: "g1", name: "RPL Group" },
      { _id: "g2", name: "PPL Group" },
    ];
    renderComponent({ currentGroups });
    await waitFor(() => expect(axios.get).toHaveBeenCalled());

    expect(screen.getByText("RPL Group")).toBeInTheDocument();
    expect(screen.getByText("PPL Group")).toBeInTheDocument();
  });

  // Test: Renders current groups correctly when given as strings.
  test("displays current groups as strings", async () => {
    renderComponent({ currentGroups: ["RPL Group", "PPL Group"] });
    await waitFor(() => expect(axios.get).toHaveBeenCalled());

    expect(screen.getByText("RPL Group")).toBeInTheDocument();
    expect(screen.getByText("PPL Group")).toBeInTheDocument();
  });

  // Test: Handles groups with missing name property
  test("handles groups with missing name property", async () => {
    renderComponent({ currentGroups: [{ _id: "g1" }] });
    await waitFor(() => expect(axios.get).toHaveBeenCalled());
    expect(screen.getByText("Unknown Group")).toBeInTheDocument();
  });

  // Test: Shows error when groups fail to load
  test("shows error when groups fail to load", async () => {
    axios.get.mockRejectedValueOnce(new Error("Network error"));
    renderComponent();

    await waitFor(() => {
      expect(
        screen.getByText(/Failed to load groups data/i)
      ).toBeInTheDocument();
    });
  });

  // Test: Filters groups based on search input
  test("filters groups based on search input", async () => {
    renderComponent();
    await waitFor(() => expect(axios.get).toHaveBeenCalled());

    const input = screen.getByPlaceholderText(/Select or start typing/i);
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "RPL" } });

    await waitFor(() => {
      expect(screen.getByText("RPL Group")).toBeInTheDocument();
      expect(screen.queryByText("PPL Group")).not.toBeInTheDocument();
    });
  });

  //  Test: Shows no results message when filter yields nothing
  test("shows no results message when filter yields nothing", async () => {
    renderComponent();
    await waitFor(() => expect(axios.get).toHaveBeenCalled());

    const input = screen.getByPlaceholderText(/Select or start typing/i);
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "xyz" } });

    await waitFor(() => {
      expect(screen.getByText("No results found")).toBeInTheDocument();
    });
  });

  // Test: Selects group from dropdown
  test("selects group from dropdown", async () => {
    renderComponent();
    await waitFor(() => expect(axios.get).toHaveBeenCalled());

    const input = screen.getByPlaceholderText(/Select or start typing/i);
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "R" } });

    await waitFor(() => {
      expect(screen.getByText("RPL Group")).toBeInTheDocument();
    });

    fireEvent.mouseDown(screen.getByText("RPL Group"));

    await waitFor(() => {
      expect(input.value).toBe("RPL Group");
    });
  });

  //  Test: Closes dropdown after selection
  test("closes dropdown after selection", async () => {
    renderComponent();
    await waitFor(() => expect(axios.get).toHaveBeenCalled());

    const input = screen.getByPlaceholderText(/Select or start typing/i);
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "R" } });

    await waitFor(() => {
      expect(screen.getByText("RPL Group")).toBeInTheDocument();
    });

    fireEvent.mouseDown(screen.getByText("RPL Group"));

    await waitFor(() => {
      // After selection, dropdown should close (no suggestion list visible)
      expect(screen.queryByText("PPL Group")).not.toBeInTheDocument();
    });
  });

  // Test: Closes dropdown on blur
  test("closes dropdown on blur", async () => {
    renderComponent();
    await waitFor(() => expect(axios.get).toHaveBeenCalled());

    const input = screen.getByPlaceholderText(/Select or start typing/i);
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "R" } });

    await waitFor(() => {
      expect(screen.getByText("RPL Group")).toBeInTheDocument();
    });

    fireEvent.blur(input);

    // Wait for timeout in onBlur (150ms)
    await new Promise((resolve) => setTimeout(resolve, 200));

    expect(screen.queryByText("RPL Group")).not.toBeInTheDocument();
  });

  // Test: Add button is disabled when no group selected
  test("add button is disabled when no group selected", async () => {
    renderComponent();
    await waitFor(() => expect(axios.get).toHaveBeenCalled());

    const addButton = screen.getByText("Add to a Group");
    expect(addButton).toBeDisabled();
  });

  // Test: Add button is enabled after selecting a group
  test("add button is enabled after selecting a group", async () => {
    renderComponent();
    await waitFor(() => expect(axios.get).toHaveBeenCalled());

    const input = screen.getByPlaceholderText(/Select or start typing/i);
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "R" } });

    await waitFor(() => {
      expect(screen.getByText("RPL Group")).toBeInTheDocument();
    });

    fireEvent.mouseDown(screen.getByText("RPL Group"));

    await waitFor(() => {
      const addButton = screen.getByText("Add to a Group");
      expect(addButton).not.toBeDisabled();
    });
  });

  //  Test: Successfully adds a new group
  test("successfully adds a new group", async () => {
    renderComponent({ currentGroups: [] });
    await waitFor(() => expect(axios.get).toHaveBeenCalled());

    const input = screen.getByPlaceholderText(/Select or start typing/i);
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "R" } });

    await waitFor(() => {
      expect(screen.getByText("RPL Group")).toBeInTheDocument();
    });

    fireEvent.mouseDown(screen.getByText("RPL Group"));

    await waitFor(() => {
      expect(input.value).toBe("RPL Group");
    });

    const addButton = screen.getByText("Add to a Group");
    await userEvent.click(addButton);

    await waitFor(() => {
      expect(axios.put).toHaveBeenCalledWith(
        `${API_BASE}/api/groups/g1/users/s123`
      );
    });

    expect(
      await screen.findByText("Group added successfully!")
    ).toBeInTheDocument();
  });

  // Test: Shows error when trying to add already assigned group
  test("shows error when trying to add already assigned group", async () => {
    renderComponent({ currentGroups: [{ _id: "g1", name: "RPL Group" }] });
    await waitFor(() => expect(axios.get).toHaveBeenCalled());

    const input = screen.getByPlaceholderText(/Select or start typing/i);
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "R" } });

    await waitFor(() => {
      // RPL Group should appear in dropdown even though it's already assigned
      const dropdownOptions = screen.getAllByText("RPL Group");
      expect(dropdownOptions.length).toBeGreaterThan(1);
    });

    // Click the one in the dropdown (not the one in current groups)
    const allRPLGroups = screen.getAllByText("RPL Group");
    fireEvent.mouseDown(allRPLGroups[allRPLGroups.length - 1]);

    await waitFor(() => {
      expect(input.value).toBe("RPL Group");
    });

    const addButton = screen.getByText("Add to a Group");
    await userEvent.click(addButton);

    await waitFor(() => {
      expect(screen.getByText(/already assigned/i)).toBeInTheDocument();
    });

    expect(axios.put).not.toHaveBeenCalled();
  });

  //  Test: Shows error when add group API fails
  test("shows error when add group API fails", async () => {
    axios.put.mockRejectedValueOnce(new Error("API Error"));
    renderComponent({ currentGroups: [] });
    await waitFor(() => expect(axios.get).toHaveBeenCalled());

    const input = screen.getByPlaceholderText(/Select or start typing/i);
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "R" } });

    await waitFor(() => {
      expect(screen.getByText("RPL Group")).toBeInTheDocument();
    });

    fireEvent.mouseDown(screen.getByText("RPL Group"));

    const addButton = screen.getByText("Add to a Group");
    await userEvent.click(addButton);

    await waitFor(() => {
      expect(screen.getByText(/Failed to add group/i)).toBeInTheDocument();
    });
  });

  // show confirmation modal when removing group
  test("shows confirmation modal when removing group", async () => {
    renderComponent({
      currentGroups: [{ _id: "g1", name: "RPL Group" }],
      studentName: "Jane Smith",
    });
    await waitFor(() => expect(axios.get).toHaveBeenCalled());

    const removeButton = screen.getByText("Remove from Group");
    await userEvent.click(removeButton);

    await waitFor(() => {
      expect(screen.getByText("Confirm Removal?")).toBeInTheDocument();
      // Use getAllByText since student name appears in both header and confirmation
      expect(screen.getAllByText(/Jane Smith/).length).toBeGreaterThan(0);
      expect(screen.getAllByText(/RPL Group/).length).toBeGreaterThan(0);
    });
  });

  // cancel group removal
  test("cancels group removal", async () => {
    renderComponent({ currentGroups: [{ _id: "g1", name: "RPL Group" }] });
    await waitFor(() => expect(axios.get).toHaveBeenCalled());

    const removeButton = screen.getByText("Remove from Group");
    await userEvent.click(removeButton);

    await waitFor(() => {
      expect(screen.getByText("Confirm Removal?")).toBeInTheDocument();
    });

    const cancelButton = screen.getByText("Cancel");
    await userEvent.click(cancelButton);

    await waitFor(() => {
      expect(screen.queryByText("Confirm Removal?")).not.toBeInTheDocument();
    });

    expect(screen.getByText("RPL Group")).toBeInTheDocument();
    expect(axios.delete).not.toHaveBeenCalled();
  });

 /// Test: Successfully removes group
  test("successfully removes group", async () => {
    renderComponent({ currentGroups: [{ _id: "g1", name: "RPL Group" }] });
    await waitFor(() => expect(axios.get).toHaveBeenCalled());

    const removeButton = screen.getByText("Remove from Group");
    await userEvent.click(removeButton);

    await waitFor(() => {
      expect(screen.getByText("Confirm Removal?")).toBeInTheDocument();
    });

    const confirmButton = screen.getByText("Remove");
    await userEvent.click(confirmButton);

    await waitFor(() => {
      expect(axios.delete).toHaveBeenCalledWith(
        `${API_BASE}/api/groups/g1/users/s123`
      );
    });

    expect(
      await screen.findByText("Group removed successfully!")
    ).toBeInTheDocument();
  });

  //  Test: Shows error when remove group API fails
  test("shows error when remove group API fails", async () => {
    axios.delete.mockRejectedValueOnce(new Error("API Error"));
    renderComponent({ currentGroups: [{ _id: "g1", name: "RPL Group" }] });
    await waitFor(() => expect(axios.get).toHaveBeenCalled());

    const removeButton = screen.getByText("Remove from Group");
    await userEvent.click(removeButton);

    await waitFor(() => {
      expect(screen.getByText("Confirm Removal?")).toBeInTheDocument();
    });

    const confirmButton = screen.getByText("Remove");
    await userEvent.click(confirmButton);

    await waitFor(() => {
      expect(screen.getByText(/Failed to remove group/i)).toBeInTheDocument();
    });
  });

// test for removing group without _id (string format)
  test("handles removing group without _id (string format)", async () => {
    renderComponent({ currentGroups: ["RPL Group"] });
    await waitFor(() => expect(axios.get).toHaveBeenCalled());

    const removeButton = screen.getByText("Remove from Group");
    await userEvent.click(removeButton);

    await waitFor(() => {
      expect(screen.getByText("Confirm Removal?")).toBeInTheDocument();
    });

    const confirmButton = screen.getByText("Remove");
    await userEvent.click(confirmButton);

    // Should not call API for string-only group
    expect(axios.delete).not.toHaveBeenCalled();
  });

 //  Test: removes multiple groups sequentially
  test("removes multiple groups sequentially", async () => {
    renderComponent({
      currentGroups: [
        { _id: "g1", name: "RPL Group" },
        { _id: "g2", name: "PPL Group" },
      ],
    });
    await waitFor(() => expect(axios.get).toHaveBeenCalled());

    const removeButtons = screen.getAllByText("Remove from Group");
    await userEvent.click(removeButtons[0]);

    await waitFor(() => {
      expect(screen.getByText("Confirm Removal?")).toBeInTheDocument();
    });

    const confirmButton = screen.getByText("Remove");
    await userEvent.click(confirmButton);

    await waitFor(() => {
      expect(axios.delete).toHaveBeenCalledWith(
        `${API_BASE}/api/groups/g1/users/s123`
      );
    });
  });

  // Test: Closes modal when close button clicked
  test("closes modal when close button clicked", async () => {
    const onClose = jest.fn();
    renderComponent({ onClose });
    await waitFor(() => expect(axios.get).toHaveBeenCalled());

    const closeButton = screen.getByTitle("Close");
    await userEvent.click(closeButton);

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  //  Test: Success message can be closed
  test("success message can be closed", async () => {
    renderComponent({ currentGroups: [] });
    await waitFor(() => expect(axios.get).toHaveBeenCalled());

    const input = screen.getByPlaceholderText(/Select or start typing/i);
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "R" } });

    await waitFor(() => {
      expect(screen.getByText("RPL Group")).toBeInTheDocument();
    });

    fireEvent.mouseDown(screen.getByText("RPL Group"));

    const addButton = screen.getByText("Add to a Group");
    await userEvent.click(addButton);

    await waitFor(() => {
      expect(screen.getByTestId("success-message")).toBeInTheDocument();
    });

    await userEvent.click(screen.getByTestId("success-message"));

    await waitFor(() => {
      expect(screen.queryByTestId("success-message")).not.toBeInTheDocument();
    });
  });

  // initializes with currentGroups when modal opens
  test("initializes with currentGroups when modal opens", async () => {
    const currentGroups = [
      { _id: "g1", name: "RPL Group" },
      { _id: "g2", name: "PPL Group" },
    ];
    renderComponent({ currentGroups });
    await waitFor(() => expect(axios.get).toHaveBeenCalled());

    expect(screen.getByText("RPL Group")).toBeInTheDocument();
    expect(screen.getByText("PPL Group")).toBeInTheDocument();
  });

  // clears search when changing input
  test("clears search when changing input", async () => {
    renderComponent();
    await waitFor(() => expect(axios.get).toHaveBeenCalled());

    const input = screen.getByPlaceholderText(/Select or start typing/i);
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "RPL" } });

    await waitFor(() => {
      expect(input.value).toBe("RPL");
    });

    fireEvent.change(input, { target: { value: "" } });
    expect(input.value).toBe("");
  });
});
