/**
 * @file addStudent.test.js
 * @purpose End-to-end-ish UI tests for the AddStudent modal component.
 *
 * Coverage focuses on:
 *  1) Async option loading & “type-ahead” UX for groups/instructors
 *  2) Client-side validation (required fields, alpha-only, email/DOB rules)
 *  3) Submit success/failure (axios POST happy/sad paths)
 *  4) Dropdown empty states + blur/timeout behavior
 *  5) Edge branches (fallbacks on GET/POST; optional onSaved)
 *
 * Conventions & Guidelines:
 *  - Prefer Testing Library queries users rely on (getByRole/getByLabelText/findBy*)
 *  - Follow AAA (Arrange-Act-Assert) and keep each “Act” small/linear
 *  - Await async updates before interacting/ asserting (waitFor/findBy*)
 *  - Scope queries to the smallest relevant container to avoid flakiness
 *  - DO NOT depend on implementation details (class names ok only for scoping)
 *  - When the component renders a plain <ul>, use role="list" (not "listbox").
 *    The ARIA “listbox” role is for ARIA combobox patterns, which we do not render.
 */

import React from "react";
import {
  render,
  screen,
  waitFor,
  within,
  act,
  fireEvent,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import AddStudent from "../components/AddStudent";
import axios from "axios";

jest.mock("axios");

/* -----------------------------------------------------------------------------
 * Test Utils
 * ---------------------------------------------------------------------------*/

/**
 * renderAddStudent
 * Renders with sensible defaults and fully mocked axios calls.
 * Override via opts to simulate different backend responses.
 */
const renderAddStudent = (opts = {}) => {
  const {
    visible = true,
    onClose = jest.fn(),
    onSaved = jest.fn(),
    groupList = [
      { _id: "g1", name: "Alpha" },
      { _id: "g2", name: "Beta" },
    ],
    instructorList = [{ _id: "i1", firstName: "Jane", lastName: "Doe" }],
    postShouldFail = false,
  } = opts;

  process.env.REACT_APP_API_BASE = "http://api";

  axios.get.mockImplementation((url) => {
    if (url.endsWith("/api/groups"))
      return Promise.resolve({ data: groupList });
    if (url.endsWith("/api/instructors"))
      return Promise.resolve({ data: instructorList });
    return Promise.resolve({ data: {} });
  });

  if (postShouldFail) {
    axios.post.mockRejectedValue({
      response: { data: { message: "Server exploded" } },
    });
  } else {
    axios.post.mockResolvedValue({ data: { ok: true } });
  }

  const utils = render(
    <AddStudent visible={visible} onClose={onClose} onSaved={onSaved} />
  );
  return { onClose, onSaved, ...utils };
};

/**
 * getDropdownContainer
 * Given the input element for a dropdown, return the nearest wrapper
 * (".combo") to scope queries (prevents accidental cross-matching).
 */
const getDropdownContainer = (inputEl) => inputEl.closest(".combo");

/* -----------------------------------------------------------------------------
 * Noise Control: silence specific React DOM warnings that do not impact test
 * semantics (kept minimal to avoid hiding real issues).
 * ---------------------------------------------------------------------------*/
const origConsoleError = console.error;
beforeAll(() => {
  jest.spyOn(console, "error").mockImplementation((...args) => {
    const msg = String(args[0] ?? "");
    // Silence only the common Testing Library act() warning to reduce noise.
    if (msg.includes("not wrapped in act(")) return;
    origConsoleError(...args);
  });
});
afterAll(() => {
  // @ts-ignore
  console.error.mockRestore?.();
});

/* -----------------------------------------------------------------------------
 * Suite
 * ---------------------------------------------------------------------------*/

describe("AddStudent modal", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  /* ---------------------------------------------------------------------------
   * Render & Visibility
   * -------------------------------------------------------------------------*/

  it("does not render when visible=false", () => {
    renderAddStudent({ visible: false });
    expect(screen.queryByText(/Add New Student/i)).not.toBeInTheDocument();
  });

  /* ---------------------------------------------------------------------------
   * Async Loading & Type-ahead Interactions
   * -------------------------------------------------------------------------*/

  it("loads groups & instructors and supports filtering", async () => {
    renderAddStudent();
    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(2));

    const [groupInput, instInput] = await screen.findAllByPlaceholderText(
      /Select or start typing/i
    );

    // Group: open + filter to empty state
    await userEvent.click(groupInput);
    await waitFor(() => expect(screen.getByText("Alpha")).toBeInTheDocument());

    await userEvent.clear(groupInput);
    await userEvent.type(groupInput, "zzz");

    // Scope to the group dropdown container; list is a plain <ul> (role="list")
    const groupCombo = getDropdownContainer(groupInput);
    const groupList = await within(groupCombo).findByRole("list");
    expect(
      within(groupList).getByText(/No results found/i)
    ).toBeInTheDocument();

    // Instructor: open + type to filter
    await userEvent.click(instInput);
    await userEvent.type(instInput, "j");
    await waitFor(() =>
      expect(screen.getByText(/Jane Doe/i)).toBeInTheDocument()
    );
  });

  /* ---------------------------------------------------------------------------
   * Validation: Required Fields
   * -------------------------------------------------------------------------*/

  it("shows validation messages when saving empty form", async () => {
    renderAddStudent();
    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(2));

    await userEvent.click(screen.getByRole("button", { name: /save/i }));

    expect(await screen.findByText(/First name required/i)).toBeInTheDocument();
    expect(screen.getByText(/Last name required/i)).toBeInTheDocument();
    expect(screen.getByText(/Email required/i)).toBeInTheDocument();
    expect(screen.getByText(/Date of birth required/i)).toBeInTheDocument();
    expect(screen.getByText(/Select a group/i)).toBeInTheDocument();
    expect(screen.getByText(/Select an instructor/i)).toBeInTheDocument();
  });

  /* ---------------------------------------------------------------------------
   * Validation: Email & DOB edge cases
   * -------------------------------------------------------------------------*/

  it("validates invalid email & future DOB while other fields are valid", async () => {
    renderAddStudent();
    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(2));

    await userEvent.type(screen.getByLabelText(/First Name/i), "John");
    await userEvent.type(screen.getByLabelText(/Last Name/i), "Smith");
    await userEvent.type(screen.getByLabelText(/Email/i), "bad-email");
    await userEvent.type(screen.getByLabelText(/Date of Birth/i), "2026-09-29");

    const [groupInput, instInput] = await screen.findAllByPlaceholderText(
      /Select or start typing/i
    );

    // Select group "Alpha"
    await userEvent.click(groupInput);
    await waitFor(() => expect(screen.getByText("Alpha")).toBeInTheDocument());
    await userEvent.click(screen.getByText("Alpha"));

    // Select instructor "Jane Doe"
    await userEvent.click(instInput);
    await userEvent.type(instInput, "j");
    await waitFor(() =>
      expect(screen.getByText(/Jane Doe/i)).toBeInTheDocument()
    );
    await userEvent.click(screen.getByText(/Jane Doe/i));

    // Save and assert field-specific errors
    await userEvent.click(screen.getByRole("button", { name: /save/i }));
    expect(await screen.findByText(/Invalid email/i)).toBeInTheDocument();
    expect(
      screen.getByText(/Date of birth cannot be in the future/i)
    ).toBeInTheDocument();
  });

  it("specifically covers email required branch (others valid)", async () => {
    renderAddStudent();
    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(2));

    await userEvent.type(screen.getByLabelText(/First Name/i), "John");
    await userEvent.type(screen.getByLabelText(/Last Name/i), "Blair");
    await userEvent.type(screen.getByLabelText(/Date of Birth/i), "2000-01-01");

    const [groupInput, instInput] = await screen.findAllByPlaceholderText(
      /Select or start typing/i
    );
    await userEvent.click(groupInput);
    await waitFor(() => screen.getByText("Alpha"));
    await userEvent.click(screen.getByText("Alpha"));

    await userEvent.click(instInput);
    await userEvent.type(instInput, "j");
    await waitFor(() => screen.getByText(/Jane Doe/i));
    await userEvent.click(screen.getByText(/Jane Doe/i));

    await userEvent.click(screen.getByRole("button", { name: /save/i }));
    expect(await screen.findByText(/Email required/i)).toBeInTheDocument();
  });

  /* ---------------------------------------------------------------------------
   * Validation: Name regex (letters only)
   * -------------------------------------------------------------------------*/

  it("shows alpha-only name validation for first and last name", async () => {
    renderAddStudent();
    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(2));

    await userEvent.type(screen.getByLabelText(/First Name/i), "John3");
    await userEvent.type(screen.getByLabelText(/Last Name/i), "Blair!");

    await userEvent.type(screen.getByLabelText(/Email/i), "x@y.com");
    await userEvent.type(screen.getByLabelText(/Date of Birth/i), "2000-01-01");

    const [groupInput, instInput] = await screen.findAllByPlaceholderText(
      /Select or start typing/i
    );
    await userEvent.click(groupInput);
    await waitFor(() => screen.getByText("Alpha"));
    await userEvent.click(screen.getByText("Alpha"));

    await userEvent.click(instInput);
    await userEvent.type(instInput, "j");
    await waitFor(() => screen.getByText(/Jane Doe/i));
    await userEvent.click(screen.getByText(/Jane Doe/i));

    await userEvent.click(screen.getByRole("button", { name: /save/i }));

    const msgs = await screen.findAllByText(/Only letters are allowed/i);
    expect(msgs.length).toBeGreaterThanOrEqual(2);
  });

  /* ---------------------------------------------------------------------------
   * Validation: One-missing edge cases
   * -------------------------------------------------------------------------*/

  it("shows ONLY instructor error when group is selected but instructor is not", async () => {
    renderAddStudent();
    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(2));

    await userEvent.type(screen.getByLabelText(/First Name/i), "John");
    await userEvent.type(screen.getByLabelText(/Last Name/i), "Blair");
    await userEvent.type(screen.getByLabelText(/Email/i), "john@ex.com");
    await userEvent.type(screen.getByLabelText(/Date of Birth/i), "2000-01-01");

    const [groupInput] = await screen.findAllByPlaceholderText(
      /Select or start typing/i
    );
    await userEvent.click(groupInput);
    await waitFor(() => screen.getByText("Alpha"));
    await userEvent.click(screen.getByText("Alpha"));

    await userEvent.click(screen.getByRole("button", { name: /save/i }));
    expect(
      await screen.findByText(/Select an instructor/i)
    ).toBeInTheDocument();
    expect(screen.queryByText(/Select a group/i)).not.toBeInTheDocument();
  });

  it("shows ONLY group error when instructor is selected but group is not", async () => {
    renderAddStudent();
    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(2));

    await userEvent.type(screen.getByLabelText(/First Name/i), "John");
    await userEvent.type(screen.getByLabelText(/Last Name/i), "Blair");
    await userEvent.type(screen.getByLabelText(/Email/i), "john@ex.com");
    await userEvent.type(screen.getByLabelText(/Date of Birth/i), "2000-01-01");

    const [, instInput] = await screen.findAllByPlaceholderText(
      /Select or start typing/i
    );
    await userEvent.click(instInput);
    await userEvent.type(instInput, "j");
    await waitFor(() => screen.getByText(/Jane Doe/i));
    await userEvent.click(screen.getByText(/Jane Doe/i));

    await userEvent.click(screen.getByRole("button", { name: /save/i }));
    expect(await screen.findByText(/Select a group/i)).toBeInTheDocument();
    expect(screen.queryByText(/Select an instructor/i)).not.toBeInTheDocument();
  });

  /* ---------------------------------------------------------------------------
   * Submit: Success & Failure
   * -------------------------------------------------------------------------*/

  it("submits successfully and calls onSaved", async () => {
    const { onSaved } = renderAddStudent();
    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(2));

    await userEvent.type(screen.getByLabelText(/First Name/i), "John");
    await userEvent.type(screen.getByLabelText(/Last Name/i), "Blair");
    await userEvent.type(
      screen.getByLabelText(/Email/i),
      "john.blair@example.com"
    );
    await userEvent.type(screen.getByLabelText(/Date of Birth/i), "2000-01-01");

    const [groupInput, instInput] = await screen.findAllByPlaceholderText(
      /Select or start typing/i
    );
    await userEvent.click(groupInput);
    await waitFor(() => expect(screen.getByText("Alpha")).toBeInTheDocument());
    await userEvent.click(screen.getByText("Alpha"));

    await userEvent.click(instInput);
    await userEvent.type(instInput, "j");
    await waitFor(() =>
      expect(screen.getByText(/Jane Doe/i)).toBeInTheDocument()
    );
    await userEvent.click(screen.getByText(/Jane Doe/i));

    await userEvent.click(screen.getByRole("button", { name: /save/i }));

    await waitFor(() => expect(axios.post).toHaveBeenCalledTimes(1));
    const [url, payload] = axios.post.mock.calls[0];
    expect(url).toMatch(/\/api\/user$/);
    expect(payload).toEqual({
      firstName: "John",
      lastName: "Blair",
      email: "john.blair@example.com",
      dob: "2000-01-01",
      groupId: "g1",
      instructorId: "i1",
    });

    await waitFor(() => expect(onSaved).toHaveBeenCalled());
  });

  it("shows server error banner when POST fails", async () => {
    const { onSaved } = renderAddStudent({ postShouldFail: true });
    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(2));

    await userEvent.type(screen.getByLabelText(/First Name/i), "John");
    await userEvent.type(screen.getByLabelText(/Last Name/i), "Blair");
    await userEvent.type(
      screen.getByLabelText(/Email/i),
      "john.blair@example.com"
    );
    await userEvent.type(screen.getByLabelText(/Date of Birth/i), "2000-01-01");

    const [groupInput, instInput] = await screen.findAllByPlaceholderText(
      /Select or start typing/i
    );
    await userEvent.click(groupInput);
    await waitFor(() => expect(screen.getByText("Alpha")).toBeInTheDocument());
    await userEvent.click(screen.getByText("Alpha"));

    await userEvent.click(instInput);
    await userEvent.type(instInput, "j");
    await waitFor(() =>
      expect(screen.getByText(/Jane Doe/i)).toBeInTheDocument()
    );
    await userEvent.click(screen.getByText(/Jane Doe/i));

    await userEvent.click(screen.getByRole("button", { name: /save/i }));
    expect(await screen.findByText(/Server exploded/i)).toBeInTheDocument();
    expect(onSaved).not.toHaveBeenCalled();
  });

  it("submits successfully even if onSaved is undefined (optional callback branch)", async () => {
    process.env.REACT_APP_API_BASE = "http://api";
    axios.get.mockImplementation((url) => {
      if (url.endsWith("/api/groups"))
        return Promise.resolve({ data: [{ _id: "g1", name: "Alpha" }] });
      if (url.endsWith("/api/instructors"))
        return Promise.resolve({
          data: [{ _id: "i1", firstName: "Jane", lastName: "Doe" }],
        });
      return Promise.resolve({ data: {} });
    });
    axios.post.mockResolvedValue({ data: { ok: true } });

    render(<AddStudent visible={true} onClose={() => {}} />); // onSaved omitted
    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(2));

    await userEvent.type(screen.getByLabelText(/First Name/i), "John");
    await userEvent.type(screen.getByLabelText(/Last Name/i), "Blair");
    await userEvent.type(screen.getByLabelText(/Email/i), "john@ex.com");
    await userEvent.type(screen.getByLabelText(/Date of Birth/i), "2000-01-01");

    const [groupInput, instInput] = await screen.findAllByPlaceholderText(
      /Select or start typing/i
    );
    await userEvent.click(groupInput);
    await waitFor(() => screen.getByText("Alpha"));
    await userEvent.click(screen.getByText("Alpha"));

    await userEvent.click(instInput);
    await userEvent.type(instInput, "j");
    await waitFor(() => screen.getByText(/Jane Doe/i));
    await userEvent.click(screen.getByText(/Jane Doe/i));

    await userEvent.click(screen.getByRole("button", { name: /save/i }));
    await waitFor(() => expect(axios.post).toHaveBeenCalledTimes(1));
  });

  /* ---------------------------------------------------------------------------
   * Loading State (in-flight POST)
   * -------------------------------------------------------------------------*/

  it("disables Save and shows 'Saving...' while POST is in-flight", async () => {
    let resolvePost;
    axios.post.mockImplementationOnce(
      () => new Promise((res) => (resolvePost = res))
    );

    renderAddStudent();
    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(2));

    await userEvent.type(screen.getByLabelText(/First Name/i), "John");
    await userEvent.type(screen.getByLabelText(/Last Name/i), "Blair");
    await userEvent.type(
      screen.getByLabelText(/Email/i),
      "john.blair@example.com"
    );
    await userEvent.type(screen.getByLabelText(/Date of Birth/i), "2000-01-01");

    const [groupInput, instInput] = await screen.findAllByPlaceholderText(
      /Select or start typing/i
    );
    await userEvent.click(groupInput);
    await waitFor(() => screen.getByText("Alpha"));
    await userEvent.click(screen.getByText("Alpha"));

    await userEvent.click(instInput);
    await userEvent.type(instInput, "j");
    await waitFor(() => screen.getByText(/Jane Doe/i));
    await userEvent.click(screen.getByText(/Jane Doe/i));

    await userEvent.click(screen.getByRole("button", { name: /save/i }));

    const savingBtn = screen.getByRole("button", { name: /saving/i });
    expect(savingBtn).toBeDisabled();

    resolvePost({ data: { ok: true } });
    await waitFor(() =>
      expect(screen.getByRole("button", { name: /save/i })).toBeEnabled()
    );
  });

  /* ---------------------------------------------------------------------------
   * Dropdown Empty States & Blur Close
   *  NOTE: Our component renders a plain <ul>, which Testing Library exposes
   *        via role="list". We scope to the nearest ".combo" container to avoid
   *        cross-matching the group dropdown.
   * -------------------------------------------------------------------------*/

  it('shows "No results found" when filtering yields nothing (Group)', async () => {
    renderAddStudent();
    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(2));

    const [groupInput] = await screen.findAllByPlaceholderText(
      /Select or start typing/i
    );

    await userEvent.click(groupInput);
    await userEvent.type(groupInput, "zzzzzz");

    const combo = getDropdownContainer(groupInput);
    const list = await within(combo).findByRole("list");
    expect(within(list).getByText(/No results found/i)).toBeInTheDocument();
  });

  it('shows "No results found" when filtering yields nothing (Instructor)', async () => {
    renderAddStudent();
    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(2));

    const [, instInput] = await screen.findAllByPlaceholderText(
      /Select or start typing/i
    );
    await userEvent.click(instInput);
    await userEvent.type(instInput, "zzzzzz");

    const combo = getDropdownContainer(instInput);
    const list = await within(combo).findByRole("list");
    expect(within(list).getByText(/No results found/i)).toBeInTheDocument();
  });

  it("closes instructor suggestion list on blur (timeout branch)", async () => {
    jest.useFakeTimers({ legacyFakeTimers: false });

    renderAddStudent();
    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(2));

    const [, instInput] = await screen.findAllByPlaceholderText(
      /Select or start typing/i
    );

    // Open the instructor list
    await userEvent.click(instInput);
    await userEvent.type(instInput, "j");

    const combo = getDropdownContainer(instInput);
    await waitFor(() =>
      expect(within(combo).getByRole("list")).toBeInTheDocument()
    );

    // Blur triggers a setTimeout to close; advance timers to simulate delay
    fireEvent.blur(instInput);
    await act(async () => {
      jest.advanceTimersByTime(200);
    });

    expect(within(combo).queryByRole("list")).not.toBeInTheDocument();
    jest.useRealTimers();
  });

  /* ---------------------------------------------------------------------------
   * Error Handling: GET failures (state update warning safe)
   * -------------------------------------------------------------------------*/

  it("shows banner when dropdown fetch fails (either endpoint)", async () => {
    process.env.REACT_APP_API_BASE = "http://api";
    axios.get.mockRejectedValueOnce(new Error("groups down")); // /api/groups
    axios.get.mockRejectedValueOnce(new Error("instructors down")); // /api/instructors

    await act(async () => {
      render(
        <AddStudent visible={true} onClose={jest.fn()} onSaved={jest.fn()} />
      );
    });

    expect(
      await screen.findByText(/Failed to load dropdown data\./i)
    ).toBeInTheDocument();
  });

  /* ---------------------------------------------------------------------------
   * Modal reopen should reset form state
   * -------------------------------------------------------------------------*/

  it("resets form when modal re-opens", async () => {
    const { rerender } = render(
      <AddStudent visible={true} onClose={jest.fn()} onSaved={jest.fn()} />
    );
    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(2));

    await userEvent.type(screen.getByLabelText(/First Name/i), "X");
    expect(screen.getByDisplayValue("X")).toBeInTheDocument();

    // Close & reopen
    rerender(
      <AddStudent visible={false} onClose={jest.fn()} onSaved={jest.fn()} />
    );
    rerender(
      <AddStudent visible={true} onClose={jest.fn()} onSaved={jest.fn()} />
    );

    expect(screen.queryByDisplayValue("X")).not.toBeInTheDocument();
  });

  /* ---------------------------------------------------------------------------
   * Branch coverage add-ons: GET fallbacks and POST fallback message
   * -------------------------------------------------------------------------*/

  it("handles dropdown GETs that return no data (uses [] fallbacks)", async () => {
    axios.get.mockImplementation((url) => {
      if (url.endsWith("/api/groups"))
        return Promise.resolve({ data: undefined });
      if (url.endsWith("/api/instructors"))
        return Promise.resolve({ data: undefined });
      return Promise.resolve({ data: {} });
    });

    render(
      <AddStudent visible={true} onClose={jest.fn()} onSaved={jest.fn()} />
    );

    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(2));

    const [groupInput, instInput] = await screen.findAllByPlaceholderText(
      /Select or start typing/i
    );

    await userEvent.click(groupInput);
    await userEvent.type(groupInput, "anything");
    {
      const combo = getDropdownContainer(groupInput);
      const list = await within(combo).findByRole("list");
      expect(within(list).getByText(/No results found/i)).toBeInTheDocument();
    }

    await userEvent.click(instInput);
    await userEvent.type(instInput, "anything");
    {
      const combo = getDropdownContainer(instInput);
      const list = await within(combo).findByRole("list");
      expect(within(list).getByText(/No results found/i)).toBeInTheDocument();
    }
  });

  it("shows default error banner when POST rejects without a response message", async () => {
    // Explicit mocks for both GETs
    axios.get.mockImplementation((url) => {
      if (url.endsWith("/api/groups"))
        return Promise.resolve({ data: [{ _id: "g1", name: "Alpha" }] });
      if (url.endsWith("/api/instructors"))
        return Promise.resolve({
          data: [{ _id: "i1", firstName: "Jane", lastName: "Doe" }],
        });
      return Promise.resolve({ data: {} });
    });

    // POST fails WITHOUT response.data.message -> hit fallback "Failed to add student."
    axios.post.mockRejectedValue(new Error("network boom"));

    render(
      <AddStudent visible={true} onClose={jest.fn()} onSaved={jest.fn()} />
    );
    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(2));

    // Fill all required fields
    await userEvent.type(screen.getByLabelText(/First Name/i), "John");
    await userEvent.type(screen.getByLabelText(/Last Name/i), "Blair");
    await userEvent.type(screen.getByLabelText(/Email/i), "x@y.com");
    await userEvent.type(screen.getByLabelText(/Date of Birth/i), "2000-01-01");

    // Select Group
    const [groupInput, instInput] = await screen.findAllByPlaceholderText(
      /Select or start typing/i
    );
    await userEvent.click(groupInput);
    await userEvent.type(groupInput, "A");
    await waitFor(() => screen.getByText("Alpha"));
    await userEvent.click(screen.getByText("Alpha"));

    // Select Instructor
    await userEvent.click(instInput);
    await userEvent.type(instInput, "j");
    await waitFor(() => screen.getByText(/Jane Doe/i));
    await userEvent.click(screen.getByText(/Jane Doe/i));

    // Submit -> expect fallback banner
    await userEvent.click(screen.getByRole("button", { name: /save/i }));
    expect(
      await screen.findByText(/Failed to add student\./i)
    ).toBeInTheDocument();
  });

  /* ---------------------------------------------------------------------------
   * Extra branch: both dropdowns missing -> dual errors
   * -------------------------------------------------------------------------*/

  it("shows BOTH group and instructor errors when neither is selected", async () => {
    renderAddStudent();
    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(2));

    await userEvent.type(screen.getByLabelText(/First Name/i), "John");
    await userEvent.type(screen.getByLabelText(/Last Name/i), "Smith");
    await userEvent.type(screen.getByLabelText(/Email/i), "john@ex.com");
    await userEvent.type(screen.getByLabelText(/Date of Birth/i), "2000-01-01");

    await userEvent.click(screen.getByRole("button", { name: /save/i }));

    expect(await screen.findByText(/Select a group/i)).toBeInTheDocument();
    expect(screen.getByText(/Select an instructor/i)).toBeInTheDocument();
  });

  it('shows "No results found" specifically in INSTRUCTOR dropdown when no instructors exist', async () => {
    // Force instructor list to be empty -> guarantees empty list branch
    renderAddStudent({ instructorList: [] });
    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(2));

    const [, instInput] = await screen.findAllByPlaceholderText(
      /Select or start typing/i
    );
    await userEvent.click(instInput);
    await userEvent.type(instInput, "zzz");

    const combo = getDropdownContainer(instInput);
    const list = await within(combo).findByRole("list");
    expect(within(list).getByText(/No results found/i)).toBeInTheDocument();
  });
});
