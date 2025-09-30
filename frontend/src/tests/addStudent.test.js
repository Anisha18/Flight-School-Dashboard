/**
 * @file addStudent.test.js
 *
 * End-to-end style unit tests for the AddStudent modal.
 * Focus: client-side validation, async dropdown population, and submit flows.
 *
 * Key patterns:
 * - Mock axios (GET for dropdowns, POST for save).
 * - Wait for async effects (dropdown data) before interacting with UI.
 * - Use Testing Library queries that reflect user behavior (getByRole, getByLabelText, etc.).
 */

import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import AddStudent from "../components/AddStudent";
import axios from "axios";

// We mock axios for all tests in this file
jest.mock("axios");

// Helper: render the modal with common defaults
const renderAddStudent = (opts = {}) => {
  const {
    visible = true,
    onClose = jest.fn(),
    onSaved = jest.fn(),
    groupList = [{ _id: "g1", name: "Alpha" }, { _id: "g2", name: "Beta" }],
    instructorList = [{ _id: "i1", firstName: "Jane", lastName: "Doe" }],
    postShouldFail = false,
  } = opts;

  // Ensure component sees an API base
  process.env.REACT_APP_API_BASE = "http://api";

  // Default GET mocks for dropdowns
  axios.get.mockImplementation((url) => {
    if (url.endsWith("/api/groups")) {
      return Promise.resolve({ data: groupList });
    }
    if (url.endsWith("/api/instructors")) {
      return Promise.resolve({ data: instructorList });
    }
    return Promise.resolve({ data: {} });
  });

  // Default POST mock (save user)
  if (postShouldFail) {
    axios.post.mockRejectedValue({
      response: { data: { message: "Server exploded" } },
    });
  } else {
    axios.post.mockResolvedValue({ data: { ok: true } });
  }

  const utils = render(<AddStudent visible={visible} onClose={onClose} onSaved={onSaved} />);

  return { onClose, onSaved, ...utils };
};

/* -------------------------------------------------------------------------- */
/*                               TESTS BEGIN                                   */
/* -------------------------------------------------------------------------- */

describe("AddStudent modal (.js)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  /**
   * Test: The modal should not render anything if visible=false.
   * Expectation: No modal heading in the DOM.
   */
  test("does not render when visible=false", () => {
    renderAddStudent({ visible: false });
    expect(screen.queryByText(/Add New Student/i)).not.toBeInTheDocument();
  });

  /**
   * Test: Loads dropdown data and supports filtering UI for both Group and Instructor combos.
   * Expectation:
   *  - GET called for groups + instructors.
   *  - Typing filters the list.
   *  - "No results found" appears when filter yields nothing.
   */
  test("loads groups & instructors on open and filters suggestions", async () => {
    renderAddStudent();

    // Wait for both dropdown GETs to resolve before interacting
    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(2));

    const [groupInput, instInput] = await screen.findAllByPlaceholderText(/Select or start typing/i);

    // Open group dropdown
    await userEvent.click(groupInput);

    // Wait for a known option to render, then assert it's visible
    await waitFor(() => expect(screen.getByText("Alpha")).toBeInTheDocument());

    // Filter groups down to none
    await userEvent.clear(groupInput);
    await userEvent.type(groupInput, "zzz");

    // No match should show "No results found"
    expect(await screen.findByText(/No results found/i)).toBeInTheDocument();

    // Open instructor dropdown & ensure at least one instructor renders
    await userEvent.click(instInput);
    await waitFor(() => expect(screen.getByText(/Jane Doe/i)).toBeInTheDocument());
  });

  /**
   * Test: Shows validation messages when saving with empty form.
   * Expectation: Required-field errors for all fields are shown.
   */
  test("shows validation messages when saving empty form", async () => {
    renderAddStudent();
    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(2));

    // Click Save immediately
    await userEvent.click(screen.getByRole("button", { name: /save/i }));

    // Required validation messages
    expect(await screen.findByText(/First name required/i)).toBeInTheDocument();
    expect(screen.getByText(/Last name required/i)).toBeInTheDocument();
    expect(screen.getByText(/Email required/i)).toBeInTheDocument();
    expect(screen.getByText(/Date of birth required/i)).toBeInTheDocument();
    expect(screen.getByText(/Select a group/i)).toBeInTheDocument();
    expect(screen.getByText(/Select an instructor/i)).toBeInTheDocument();
  });

  /**
   * Test: Validates bad email and a future date of birth while other fields are valid.
   * Expectation: Specific errors for email and DOB appear. Group/Instructor chosen successfully.
   */
  test("validates invalid email & future DOB", async () => {
    renderAddStudent();
    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(2));

    // Fill fields (bad email + future DOB)
    await userEvent.type(screen.getByPlaceholderText(/e\.g\., John/i), "John");
    await userEvent.type(screen.getByPlaceholderText(/e\.g\., Blair/i), "Smith");
    await userEvent.type(screen.getByPlaceholderText(/e\.g\., jblair@gmail\.com/i), "bad-email");
    await userEvent.type(screen.getByLabelText(/Date of Birth/i), "2026-09-29");

    // Select Group: open, wait to render, click "Alpha"
    const [groupInput, instInput] = await screen.findAllByPlaceholderText(/Select or start typing/i);
    await userEvent.click(groupInput);
    await waitFor(() => expect(screen.getByText("Alpha")).toBeInTheDocument());
    await userEvent.click(screen.getByText("Alpha"));

    // Select Instructor: open, wait to render, click "Jane Doe"
    await userEvent.click(instInput);
    await waitFor(() => expect(screen.getByText(/Jane Doe/i)).toBeInTheDocument());
    await userEvent.click(screen.getByText(/Jane Doe/i));

    // Save
    await userEvent.click(screen.getByRole("button", { name: /save/i }));

    // Expect only the relevant validation messages (email + DOB)
    expect(await screen.findByText(/Invalid email/i)).toBeInTheDocument();
    expect(screen.getByText(/Date of birth cannot be in the future/i)).toBeInTheDocument();
  });

  /**
   * Test: Successful submit calls POST and then onSaved.
   * Expectation:
   *  - axios.post called with expected payload
   *  - onSaved callback invoked
   */
  test("saves successfully and calls onSaved", async () => {
    const { onSaved } = renderAddStudent();
    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(2));

    // Fill valid fields
    await userEvent.type(screen.getByPlaceholderText(/e\.g\., John/i), "John");
    await userEvent.type(screen.getByPlaceholderText(/e\.g\., Blair/i), "Blair");
    await userEvent.type(
      screen.getByPlaceholderText(/e\.g\., jblair@gmail\.com/i),
      "john.blair@example.com"
    );
    await userEvent.type(screen.getByLabelText(/Date of Birth/i), "2000-01-01");

    // Select group
    const [groupInput, instInput] = await screen.findAllByPlaceholderText(/Select or start typing/i);
    await userEvent.click(groupInput);
    await waitFor(() => expect(screen.getByText("Alpha")).toBeInTheDocument());
    await userEvent.click(screen.getByText("Alpha"));

    // Select instructor
    await userEvent.click(instInput);
    await waitFor(() => expect(screen.getByText(/Jane Doe/i)).toBeInTheDocument());
    await userEvent.click(screen.getByText(/Jane Doe/i));

    // Save
    await userEvent.click(screen.getByRole("button", { name: /save/i }));

    // Assert axios.post fired with expected URL and payload
    await waitFor(() => expect(axios.post).toHaveBeenCalledTimes(1));

    const [url, payload] = axios.post.mock.calls[0];
    expect(url).toMatch(/\/api\/user$/);
    expect(payload).toEqual({
      firstName: "John",
      lastName: "Blair",
      email: "john.blair@example.com",
      dob: "2000-01-01",
      groupId: "g1",       // from selecting "Alpha"
      instructorId: "i1",  // from selecting "Jane Doe"
    });

    // onSaved should be called after successful POST
    await waitFor(() => expect(onSaved).toHaveBeenCalled());
  });

  /**
   * Test: When POST fails, an error banner shows the server message.
   * Expectation: Alert banner displays the backend error and onSaved is not called.
   */
  test("shows server error banner when POST fails", async () => {
    const { onSaved } = renderAddStudent({ postShouldFail: true });
    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(2));

    // Fill valid fields
    await userEvent.type(screen.getByPlaceholderText(/e\.g\., John/i), "John");
    await userEvent.type(screen.getByPlaceholderText(/e\.g\., Blair/i), "Blair");
    await userEvent.type(
      screen.getByPlaceholderText(/e\.g\., jblair@gmail\.com/i),
      "john.blair@example.com"
    );
    await userEvent.type(screen.getByLabelText(/Date of Birth/i), "2000-01-01");

    // Select group
    const [groupInput, instInput] = await screen.findAllByPlaceholderText(/Select or start typing/i);
    await userEvent.click(groupInput);
    await waitFor(() => expect(screen.getByText("Alpha")).toBeInTheDocument());
    await userEvent.click(screen.getByText("Alpha"));

    // Select instructor
    await userEvent.click(instInput);
    await waitFor(() => expect(screen.getByText(/Jane Doe/i)).toBeInTheDocument());
    await userEvent.click(screen.getByText(/Jane Doe/i));

    // Save (will fail)
    await userEvent.click(screen.getByRole("button", { name: /save/i }));

    // Expect banner with server error
    expect(await screen.findByText(/Server exploded/i)).toBeInTheDocument();
    expect(onSaved).not.toHaveBeenCalled();
  });

  /**
   * Test: When filtering returns no matches, show "No results found".
   * Expectation: The empty state line renders in the suggestion list.
   */
  test('shows "No results found" when filtering yields nothing', async () => {
    renderAddStudent();
    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(2));

    const [groupInput] = await screen.findAllByPlaceholderText(/Select or start typing/i);
    await userEvent.click(groupInput);
    await userEvent.type(groupInput, "zzzzzz");

    expect(await screen.findByText(/No results found/i)).toBeInTheDocument();
  });
});
