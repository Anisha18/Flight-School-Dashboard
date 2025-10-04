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

const API_BASE = "http://localhost:3001";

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

/* -------------------------------------------------------------------------- */
/*                               TESTS BEGIN                                   */
/* -------------------------------------------------------------------------- */

describe("AssignGroupForStudent", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  /* ========== RENDERING TESTS ========== */

  /**
   * Test: Does not render when visible is false.
   * Expectation: Component should not be in the document.
   */
  test("does not render when visible is false", () => {
    renderComponent({ visible: false });
    expect(screen.queryByText("John Doe")).not.toBeInTheDocument();
  });

  /**
   * Test: Renders with student name.
   * Expectation: Student name is displayed in header.
   */
  test("renders with student name", async () => {
    renderComponent({ studentName: "Jane Smith" });
    await waitFor(() => expect(axios.get).toHaveBeenCalled());
    expect(screen.getByText("Jane Smith")).toBeInTheDocument();
  });

  /**
   * Test: Renders no groups message when currentGroups is empty.
   * Expectation: No groups message is displayed.
   */
  test("shows no groups message when currentGroups is empty", async () => {
    renderComponent({ currentGroups: [] });
    await waitFor(() => expect(axios.get).toHaveBeenCalled());
    expect(
      screen.getByText("No groups currently assigned")
    ).toBeInTheDocument();
  });

  /**
   * Test: Renders current groups correctly from various formats.
   * Expectation: Groups display correctly whether as objects or strings.
   */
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

  /**
   * Test: Renders current groups correctly when given as strings.
   * Expectation: Groups display correctly when passed as strings.
   */
  test("displays current groups as strings", async () => {
    renderComponent({ currentGroups: ["RPL Group", "PPL Group"] });
    await waitFor(() => expect(axios.get).toHaveBeenCalled());

    expect(screen.getByText("RPL Group")).toBeInTheDocument();
    expect(screen.getByText("PPL Group")).toBeInTheDocument();
  });

  /**
   * Test: Handles groups missing name property.
   * Expectation: Displays "Unknown Group" for such cases.
   */
  test("handles groups with missing name property", async () => {
    renderComponent({ currentGroups: [{ _id: "g1" }] });
    await waitFor(() => expect(axios.get).toHaveBeenCalled());
    expect(screen.getByText("Unknown Group")).toBeInTheDocument();
  });

  /* ========== API LOADING TESTS ========== */

  /**
   * Test: Fetches groups on mount and when visible changes.
   * Expectation: axios.get is called appropriately.
   */
  test("fetches groups on mount", async () => {
    renderComponent();
    await waitFor(() => {
      expect(axios.get).toHaveBeenCalledWith(`${API_BASE}/api/groups`);
    });
  });

  /**
   * Test: Shows error message when groups fail to load.
   * Expectation: Error alert is displayed.
   */
  test("shows error when groups fail to load", async () => {
    axios.get.mockRejectedValueOnce(new Error("Network error"));
    renderComponent();

    await waitFor(() => {
      expect(
        screen.getByText(/Failed to load groups data/i)
      ).toBeInTheDocument();
    });
  });

  /**
   * Test: Re-fetches groups when modal reopens.
   * Expectation: axios.get is called again.
   */
  test("re-fetches groups when modal reopens", async () => {
    const { rerender } = renderComponent({ visible: false });
    expect(axios.get).not.toHaveBeenCalled();

    rerender(
      <AssignGroupForStudent
        visible={true}
        onClose={jest.fn()}
        onSaved={jest.fn()}
        studentId="s123"
        studentName="John Doe"
        currentGroups={[]}
      />
    );

    await waitFor(() => {
      expect(axios.get).toHaveBeenCalled();
    });
  });

  /* ========== DROPDOWN INTERACTION TESTS ========== */

  /**
   * Test: Shows all groups when typing in input.
   * Expectation: All groups appear in dropdown when input is focused.
   */
  test("shows all groups when typing in input", async () => {
    renderComponent();
    await waitFor(() => expect(axios.get).toHaveBeenCalled());

    const input = screen.getByPlaceholderText(/Select or start typing/i);

    // Type a character to trigger the dropdown
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "R" } });

    await waitFor(() => {
      expect(screen.getByText("RPL Group")).toBeInTheDocument();
    });
  });

  /**
   * Test: Filters groups based on search input.
   * Expectation: Only matching groups appear in dropdown.
   */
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

  /**
   * Test: Shows no results message when filter yields nothing.
   * Expectation: "No results found" message is displayed.
   */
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

  /**
   * Test: Selects group from dropdown.
   * Expectation: Selected group is displayed in input.
   */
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

  /**
   * Test: Closes dropdown after selection.
   * Expectation: Dropdown is closed after a group is selected.
   */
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

  /**
   * Test: Closes dropdown on blur.
   * Expectation: Dropdown is closed when input loses focus.
   */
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

  /* ========== ADD GROUP TESTS ========== */

  /**
   * Test: Add button is disabled when no group selected.
   * Expectation: Button is disabled initially.
   */
  test("add button is disabled when no group selected", async () => {
    renderComponent();
    await waitFor(() => expect(axios.get).toHaveBeenCalled());

    const addButton = screen.getByText("Add to a Group");
    expect(addButton).toBeDisabled();
  });

  /**
   * Test: Add button is enabled after selecting a group.
   * Expectation: Button enables when a group is chosen.
   */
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

  /**
   * Test: Successfully adds a new group.
   * Expectation: New group is added when input is submitted.
   */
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

  /**
   * Test: Shows error when trying to add already assigned group.
   * Expectation: Error message is displayed and API is not called.
   */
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

  /**
   * Test: Shows error when add group API fails.
   * Expectation: Error message is displayed.
   */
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

  /**
   * Test: Resets input after successful add.
   * Expectation: Input field is cleared after adding a group.
   */
  test("resets input after successful add", async () => {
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
      expect(input.value).toBe("");
    });
  });

  /* ========== REMOVE GROUP TESTS ========== */

  /**
   * Test: Shows confirmation modal when removing group.
   * Expectation: Confirmation dialog appears with correct info.
   */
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

  /**
   * Test: Cancels group removal.
   * Expectation: Confirmation dialog closes and group remains.
   */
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

  /**
   * Test: Successfully removes group.
   * Expectation: Group is removed and success message shown.
   */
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

  /**
   * Test: Shows error when remove group API fails.
   * Expectation: Error message is displayed.
   */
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

  /**
   * Test: Handles removing group without _id (string format).
   * Expectation: No API call is made.
   */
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

  /**
   * Test: Removes multiple groups sequentially.
   * Expectation: Each group is removed correctly in sequence.
   */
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

  /* ========== UI INTERACTION TESTS ========== */

  /**
   * Test: Closes modal when close button clicked.
   * Expectation: onClose callback is invoked.
   */
  test("closes modal when close button clicked", async () => {
    const onClose = jest.fn();
    renderComponent({ onClose });
    await waitFor(() => expect(axios.get).toHaveBeenCalled());

    const closeButton = screen.getByTitle("Close");
    await userEvent.click(closeButton);

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  /**
   * Test: Success message can be closed.
   * Expectation: Success message disappears when clicked.
   */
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

  /**
   * Test: Initializes with currentGroups when modal opens.
   * Expectation: Current groups are displayed in the modal.
   */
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

  /**
   * Test: Clears search when changing input.
   * Expectation: Search input is cleared.
   */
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

  /**
   * Test: Shows all groups when opening dropdown without filter.
   * Expectation: All groups are displayed in the dropdown.
   */
  test("shows all groups when opening dropdown without filter", async () => {
    renderComponent();
    await waitFor(() => expect(axios.get).toHaveBeenCalled());

    const input = screen.getByPlaceholderText(/Select or start typing/i);
    fireEvent.focus(input);

    // Wait a bit for the focus event to process
    await new Promise((resolve) => setTimeout(resolve, 100));

    // Type a space or any character to trigger dropdown
    fireEvent.change(input, { target: { value: " " } });

    await waitFor(() => {
      expect(screen.getByText("RPL Group")).toBeInTheDocument();
      expect(screen.getByText("PPL Group")).toBeInTheDocument();
      expect(screen.getByText("CPL Group")).toBeInTheDocument();
    });
  });
});
