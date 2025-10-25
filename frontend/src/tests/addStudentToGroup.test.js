/**
 * @file addStudentToGroup.test.js
 * @purpose Unit tests for the AddStudentToGroup modal.
 *
 * Scope covered:
 *  1) Data loading for students/members and exclusion rules
 *  2) Type-ahead UX (open/close, filtering by name/email, empty state)
 *  3) Duplicate-name flow requiring email confirmation, including mismatch/match paths
 *  4) PUT success/fail paths and banner behavior
 *  5) Disabled states (no selection; all assigned; in-flight)
 *  6) Members section (empty vs. table rendering)
 *  7) Modal reopen resets internal state
 *  8) Error banner clears on user interaction
 *  9) Branch coverage for `pickStudent` (dup → unique → dup) and onChange clearing
 * 10) Fallback branches when API returns undefined or sparse data
 */

import React from "react";
import {
  render,
  screen,
  waitFor,
  within,
  act,
  fireEvent,
  cleanup,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import axios from "axios";

jest.mock("axios");

/* =============================================================================
 * Fixtures
 * ========================================================================== */

const API_BASE = "http://api";
const DEFAULT_GROUP_ID = "g123";
const DEFAULT_GROUP_NAME = "Falcons";

const studentsFixture = [
  { _id: "u1", firstName: "Alice", lastName: "Brown", email: "alice@ex.com" },
  { _id: "u2", firstName: "Bob", lastName: "Carter", email: "bob@ex.com" },
  { _id: "u3", firstName: "Chris", lastName: "Lee", email: "chris1@ex.com" },
  { _id: "u4", firstName: "Chris", lastName: "Lee", email: "chris2@ex.com" },
  { _id: "u5", firstName: "Dana", lastName: "King", email: "dana@ex.com" },
];

const membersFixture = [{ _id: "u5", firstName: "Dana", lastName: "King" }];

let AddStudentToGroup;

/** Finds the .combo wrapper for the type-ahead input, to scope list queries. */
const getCombo = (inputEl) => inputEl.closest(".combo");

/**
 * Standard renderer with configurable fixtures and request outcomes.
 * Asserts groupId is passed via params to the members endpoint.
 */
const renderAdd = (opts = {}) => {
  const {
    visible = true,
    onClose = jest.fn(),
    onAdded = jest.fn(),
    groupId = DEFAULT_GROUP_ID,
    groupName = DEFAULT_GROUP_NAME,
    existingMemberIds = [],
    students = studentsFixture,
    members = membersFixture,
    putShouldFail = false,
    putFailMessage,
    getShouldFail = false,
  } = opts;

  process.env.REACT_APP_API_BASE = API_BASE;
  if (!AddStudentToGroup) {
    // eslint-disable-next-line global-require
    AddStudentToGroup = require("../components/addStudentToGroup").default;
  }

  // GET students + members
  if (getShouldFail) {
    axios.get.mockRejectedValue(new Error("boom"));
  } else {
    axios.get.mockImplementation((url, cfg) => {
      if (url === `${API_BASE}/api/students`) {
        return Promise.resolve({ data: { students } });
      }
      if (url === `${API_BASE}/api/users-with-groups`) {
        expect(cfg?.params?.groupId).toBe(groupId);
        return Promise.resolve({ data: members });
      }
      return Promise.resolve({ data: {} });
    });
  }

  // PUT add user to group
  if (putShouldFail) {
    axios.put.mockRejectedValue(
      putFailMessage
        ? { response: { data: { message: putFailMessage } } }
        : new Error("network")
    );
  } else {
    axios.put.mockResolvedValue({ data: { ok: true } });
  }

  const utils = render(
    <AddStudentToGroup
      visible={visible}
      onClose={onClose}
      groupId={groupId}
      groupName={groupName}
      existingMemberIds={existingMemberIds}
      onAdded={onAdded}
    />
  );

  return { onClose, onAdded, groupId, groupName, ...utils };
};

/**
 * Renderer specialized for fallback-branch coverage.
 * Allows returning `undefined` payloads to exercise `(x || [])` paths
 * and sparse students for `(field || "")` → "Unknown".
 */
const renderAddWithCustomAxiosGet = ({
  studentsData, // value for sRes.data.students (undefined triggers fallback [])
  membersData, // value for mRes.data          (undefined triggers fallback [])
}) => {
  process.env.REACT_APP_API_BASE = API_BASE;
  if (!AddStudentToGroup) {
    // eslint-disable-next-line global-require
    AddStudentToGroup = require("../components/addStudentToGroup").default;
  }

  axios.get.mockImplementation((url, cfg) => {
    if (url === `${API_BASE}/api/students`) {
      return Promise.resolve({ data: { students: studentsData } });
    }
    if (url === `${API_BASE}/api/users-with-groups`) {
      expect(cfg?.params?.groupId).toBe(DEFAULT_GROUP_ID);
      return Promise.resolve({ data: membersData });
    }
    return Promise.resolve({ data: {} });
  });

  axios.put.mockResolvedValue({ data: { ok: true } });

  return render(
    <AddStudentToGroup
      visible
      onClose={jest.fn()}
      groupId={DEFAULT_GROUP_ID}
      groupName={DEFAULT_GROUP_NAME}
    />
  );
};

/* =============================================================================
 * Jest rig
 * ========================================================================== */

const origConsoleError = console.error;

beforeAll(() => {
  // Silence noisy act() warnings without hiding real errors.
  jest.spyOn(console, "error").mockImplementation((...args) => {
    const msg = String(args[0] ?? "");
    if (msg.includes("not wrapped in act(")) return;
    origConsoleError(...args);
  });
});

afterAll(() => {
  // @ts-ignore
  console.error.mockRestore?.();
});

beforeEach(() => {
  jest.resetAllMocks();
});

afterEach(() => {
  cleanup();
});

/* =============================================================================
 * Suite
 * ========================================================================== */

describe("AddStudentToGroup modal", () => {
  /** Visibility guard: component returns null when not visible. */
  it("does not render when visible=false (visibility guard)", () => {
    renderAdd({ visible: false });
    expect(screen.queryByText(/Add student to/i)).not.toBeInTheDocument();
  });

  /**
   * Loads both endpoints and shows students excluding those already members.
   * Expected: "Dana King" is excluded; other names are present.
   */
  it("loads students & members; excludes current members from suggestions", async () => {
    renderAdd();
    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(2));

    const input = screen.getByPlaceholderText(/Start typing to search/i);
    await userEvent.click(input);

    const combo = getCombo(input);
    const list = await within(combo).findByRole("list");
    expect(within(list).queryByText(/Dana King/)).not.toBeInTheDocument();
    expect(within(list).getByText("Alice Brown")).toBeInTheDocument();
    expect(within(list).getByText("Bob Carter")).toBeInTheDocument();
    expect(
      within(list).getAllByText("Chris Lee").length
    ).toBeGreaterThanOrEqual(1);
  });

  /**
   * Type-ahead filtering:
   * - By name ('alice') shows Alice only
   * - By email ('bob@ex.com') shows Bob only
   * - Unmatched query shows "No matches."
   */
  it("filters by name and email; shows 'No matches.' for empty results", async () => {
    renderAdd();
    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(2));
    const input = screen.getByPlaceholderText(/Start typing to search/i);
    await userEvent.click(input);

    // name query
    await userEvent.type(input, "alice");
    {
      const combo = getCombo(input);
      const list = await within(combo).findByRole("list");
      expect(within(list).getByText("Alice Brown")).toBeInTheDocument();
      expect(within(list).queryByText("Bob Carter")).not.toBeInTheDocument();
    }

    // email query
    await userEvent.clear(input);
    await userEvent.type(input, "bob@ex.com");
    {
      const combo = getCombo(input);
      const list = await within(combo).findByRole("list");
      expect(within(list).getByText("Bob Carter")).toBeInTheDocument();
      expect(within(list).queryByText("Alice Brown")).not.toBeInTheDocument();
    }

    // no results
    await userEvent.clear(input);
    await userEvent.type(input, "zzzzzz");
    {
      const combo = getCombo(input);
      const list = await within(combo).findByRole("list");
      expect(within(list).getByText(/No matches\./i)).toBeInTheDocument();
    }
  });

  /**
   * Blur behavior: the suggestions list closes a moment after blur.
   * Expected: list disappears after timers advance.
   */
  it("closes suggestion list on blur via timeout (UX: click-away/blur)", async () => {
    jest.useFakeTimers({ legacyFakeTimers: false });
    renderAdd();
    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(2));
    const input = screen.getByPlaceholderText(/Start typing to search/i);
    await userEvent.click(input);
    await userEvent.type(input, "a");

    const combo = getCombo(input);
    await waitFor(() =>
      expect(within(combo).getByRole("list")).toBeInTheDocument()
    );

    fireEvent.blur(input);
    await act(async () => {
      jest.advanceTimersByTime(200);
    });

    expect(within(combo).queryByRole("list")).not.toBeInTheDocument();
    jest.useRealTimers();
  });

  /**
   * Guard against free-text: “Add” should be disabled until a list item is chosen.
   * Expected: Add stays disabled after typing free text.
   */
  it("keeps Add button disabled if user doesn't select from suggestions (no free-text submit)", async () => {
    renderAdd();
    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(2));

    const addBtn = screen.getByRole("button", { name: /Add to group/i });
    const input = screen.getByPlaceholderText(/Start typing to search/i);
    await userEvent.type(input, "Alice Brown");

    expect(addBtn).toBeDisabled();
  });

  /**
   * Happy path: choose Alice → “Add” triggers PUT → calls onAdded & onClose.
   * Expected: correct PUT URL, callbacks fired.
   */
  it("happy path: selecting a student enables Add and PUT succeeds; calls onAdded & onClose", async () => {
    const { onAdded, onClose, groupId } = renderAdd();
    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(2));

    const input = screen.getByPlaceholderText(/Start typing to search/i);
    await userEvent.click(input);
    const combo = getCombo(input);
    const list = await within(combo).findByRole("list");
    fireEvent.mouseDown(within(list).getByText("Alice Brown"));

    const addBtn = screen.getByRole("button", { name: /Add to group/i });
    expect(addBtn).toBeEnabled();
    await userEvent.click(addBtn);

    await waitFor(() => expect(axios.put).toHaveBeenCalledTimes(1));
    const [url] = axios.put.mock.calls[0];
    expect(url).toBe(`${API_BASE}/api/groups/${groupId}/users/u1`);
    await waitFor(() => expect(onAdded).toHaveBeenCalled());
    await waitFor(() => expect(onClose).toHaveBeenCalled());
  });

  /**
   * Duplicate-name flow (Chris Lee) with mismatched email:
   * Expected: Add enabled only once email typed; mismatch shows error banner.
   */
  it("duplicate-name flow: requires email confirmation; shows banner on mismatched email", async () => {
    renderAdd();
    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(2));
    const input = screen.getByPlaceholderText(/Start typing to search/i);
    await userEvent.click(input);
    const combo = getCombo(input);
    const list = await within(combo).findByRole("list");

    const chrisOptions = within(list).getAllByText("Chris Lee");
    fireEvent.mouseDown(chrisOptions[0]);

    const emailConfirm = await screen.findByPlaceholderText(
      /name@example\.com/i
    );
    const addBtn = screen.getByRole("button", { name: /Add to group/i });
    expect(addBtn).toBeDisabled();

    await userEvent.type(emailConfirm, "wrong@ex.com");
    expect(addBtn).toBeEnabled();
    await userEvent.click(addBtn);

    expect(
      await screen.findByText(/Email doesn’t match any “Chris Lee”/i)
    ).toBeInTheDocument();
  });

  /**
   * Duplicate-name flow with correct email:
   * Expected: Disambiguates to user u4 and PUTs correct URL.
   */
  it("duplicate-name flow: correct email disambiguates and PUTs the matching student", async () => {
    const { groupId } = renderAdd();
    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(2));
    const input = screen.getByPlaceholderText(/Start typing to search/i);
    await userEvent.click(input);
    const combo = getCombo(input);
    const list = await within(combo).findByRole("list");

    const chrisOptions = within(list).getAllByText("Chris Lee");
    fireEvent.mouseDown(chrisOptions[0]);
    const emailConfirm = await screen.findByPlaceholderText(
      /name@example\.com/i
    );
    await userEvent.type(emailConfirm, "chris2@ex.com");
    await userEvent.click(
      screen.getByRole("button", { name: /Add to group/i })
    );

    await waitFor(() => expect(axios.put).toHaveBeenCalledTimes(1));
    const [url] = axios.put.mock.calls[0];
    expect(url).toBe(`${API_BASE}/api/groups/${groupId}/users/u4`);
  });

  /**
   * PUT failure with server message:
   * Expected: Shows provided message in error banner.
   */
  it("PUT failure shows server message when provided", async () => {
    renderAdd({ putShouldFail: true, putFailMessage: "Already in group" });
    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(2));
    const input = screen.getByPlaceholderText(/Start typing to search/i);
    await userEvent.click(input);
    const combo = getCombo(input);
    const list = await within(combo).findByRole("list");
    fireEvent.mouseDown(within(list).getByText("Alice Brown"));

    await userEvent.click(
      screen.getByRole("button", { name: /Add to group/i })
    );
    expect(await screen.findByText(/Already in group/i)).toBeInTheDocument();
  });

  /**
   * PUT failure without server message:
   * Expected: Shows default error banner text.
   */
  it("PUT failure shows default banner when server provides no message", async () => {
    renderAdd({ putShouldFail: true });
    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(2));
    const input = screen.getByPlaceholderText(/Start typing to search/i);
    await userEvent.click(input);
    const combo = getCombo(input);
    const list = await within(combo).findByRole("list");
    fireEvent.mouseDown(within(list).getByText("Bob Carter"));

    await userEvent.click(
      screen.getByRole("button", { name: /Add to group/i })
    );
    expect(
      await screen.findByText(/Failed to add student to group\./i)
    ).toBeInTheDocument();
  });

  /**
   * Any GET failure:
   * Expected: Banner “Failed to load data.” is rendered.
   */
  it("shows banner when either dropdown GET fails (students/members)", async () => {
    renderAdd({ getShouldFail: true });
    expect(
      await screen.findByText(/Failed to load data\./i)
    ).toBeInTheDocument();
  });

  /**
   * All students already assigned:
   * Expected: Input disabled, Add disabled, alternate placeholder shown.
   */
  it("disables input and Add button when everyone is already assigned", async () => {
    const allIds = studentsFixture.map((s) => s._id);
    renderAdd({ existingMemberIds: allIds });
    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(2));

    const input = screen.getByPlaceholderText(/All students are already/i);
    expect(input).toBeDisabled();

    const addBtn = screen.getByRole("button", { name: /Add to group/i });
    expect(addBtn).toBeDisabled();
  });

  /**
   * Members section rendering:
   * - No members → empty state card
   * - Members present → table rendered
   */
  it("renders empty state when no members; renders table when members exist", async () => {
    renderAdd({ members: [] });
    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(2));
    expect(
      screen.getByText(/No students in this group yet\./i)
    ).toBeInTheDocument();

    cleanup();
    jest.resetAllMocks();
    renderAdd({ members: membersFixture });
    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(2));
    expect(screen.getByText(/^Student$/)).toBeInTheDocument();
    expect(screen.getByText("Dana King")).toBeInTheDocument();
  });

  /**
   * Loading state during PUT:
   * Expected: Button text “Adding…” and disabled while request is in-flight;
   * restores to enabled after resolve.
   */
  it("shows 'Adding…' and disables Add during PUT in-flight (loading state)", async () => {
    let resolvePut;
    axios.put.mockImplementationOnce(
      () => new Promise((res) => (resolvePut = res))
    );

    renderAdd();
    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(2));

    const input = screen.getByPlaceholderText(/Start typing to search/i);
    await userEvent.click(input);
    const combo = getCombo(input);
    const list = await within(combo).findByRole("list");
    fireEvent.mouseDown(within(list).getByText("Alice Brown"));

    await userEvent.click(
      screen.getByRole("button", { name: /Add to group/i })
    );
    const addingBtn = screen.getByRole("button", { name: /Adding…/i });
    expect(addingBtn).toBeDisabled();

    resolvePut({ data: { ok: true } });
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: /Add to group/i })
      ).toBeEnabled()
    );
  });

  /**
   * Reopen modal fresh:
   * Expected: Inputs/state cleared after close → reopen cycle.
   */
  it("resets input/state when modal closes and reopens (fresh form)", async () => {
    axios.get.mockImplementation((url) => {
      if (url === `${API_BASE}/api/students`) {
        return Promise.resolve({ data: { students: studentsFixture } });
      }
      if (url === `${API_BASE}/api/users-with-groups`) {
        return Promise.resolve({ data: membersFixture });
      }
      return Promise.resolve({ data: {} });
    });

    process.env.REACT_APP_API_BASE = API_BASE;
    if (!AddStudentToGroup) {
      // eslint-disable-next-line global-require
      AddStudentToGroup = require("../components/addStudentToGroup").default;
    }

    const { rerender } = render(
      <AddStudentToGroup
        visible={true}
        onClose={jest.fn()}
        groupId={DEFAULT_GROUP_ID}
        groupName={DEFAULT_GROUP_NAME}
      />
    );

    await screen.findByPlaceholderText(/Start typing to search/i);
    const input = screen.getByPlaceholderText(/Start typing to search/i);
    await userEvent.type(input, "Ali");
    expect(screen.getByDisplayValue("Ali")).toBeInTheDocument();

    // Close → reopen
    rerender(
      <AddStudentToGroup
        visible={false}
        onClose={jest.fn()}
        groupId={DEFAULT_GROUP_ID}
        groupName={DEFAULT_GROUP_NAME}
      />
    );
    rerender(
      <AddStudentToGroup
        visible={true}
        onClose={jest.fn()}
        groupId={DEFAULT_GROUP_ID}
        groupName={DEFAULT_GROUP_NAME}
      />
    );

    await screen.findByPlaceholderText(/Start typing to search/i);
    expect(screen.queryByDisplayValue("Ali")).not.toBeInTheDocument();
  });

  /**
   * Banner clears on user interactions (typing/selecting):
   * Expected: after an error is shown, typing clears the banner.
   */
  it("clears any error banner as the user types/changes selection (UX affordance)", async () => {
    renderAdd({ putShouldFail: true, putFailMessage: "X" });
    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(2));

    const input = screen.getByPlaceholderText(/Start typing to search/i);
    await userEvent.click(input);
    const combo = getCombo(input);
    const list = await within(combo).findByRole("list");
    fireEvent.mouseDown(within(list).getByText("Alice Brown"));

    await userEvent.click(
      screen.getByRole("button", { name: /Add to group/i })
    );
    expect(await screen.findByText("X")).toBeInTheDocument();

    await userEvent.type(input, "A");
    await waitFor(() =>
      expect(screen.queryByText("X")).not.toBeInTheDocument()
    );
  });

  /**
   * Branch coverage: pickStudent
   * Scenario: duplicate → unique → duplicate.
   * Expected:
   *  - Selecting duplicate shows confirm email input
   *  - Selecting unique clears confirm email (input hidden)
   *  - Selecting duplicate again shows confirm input with empty value
   */
  it("explicitly covers pickStudent branches (dup → unique → dup) and verifies confirmEmail is cleared", async () => {
    renderAdd();
    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(2));

    const input = screen.getByPlaceholderText(/Start typing to search/i);
    await userEvent.click(input);

    // 1) duplicate (Chris) → needEmail=true
    let combo = getCombo(input);
    let list = await within(combo).findByRole("list");
    const chrisOptionsInitial = within(list).getAllByText("Chris Lee");
    await act(async () => {
      fireEvent.mouseDown(chrisOptionsInitial[0]);
    });

    let emailInput = await screen.findByPlaceholderText(/name@example\.com/i);
    await userEvent.type(emailInput, "temp@ex.com");

    // 2) unique (Alice) → else branch clears confirmEmail
    await userEvent.click(input);
    await userEvent.clear(input);
    await userEvent.type(input, "Ali");
    combo = getCombo(input);
    list = await within(combo).findByRole("list");
    await act(async () => {
      fireEvent.mouseDown(within(list).getByText("Alice Brown"));
    });
    await waitFor(() =>
      expect(
        screen.queryByPlaceholderText(/name@example\.com/i)
      ).not.toBeInTheDocument()
    );

    // 3) back to duplicate (Chris) → confirm field reappears empty
    await userEvent.click(input);
    await userEvent.clear(input);
    await userEvent.type(input, "Chris");
    combo = getCombo(input);
    list = await within(combo).findByRole("list");
    const chrisOptionsAgain = within(list).getAllByText("Chris Lee");
    await act(async () => {
      fireEvent.mouseDown(chrisOptionsAgain[1]);
    });

    emailInput = await screen.findByPlaceholderText(/name@example\.com/i);
    expect(emailInput).toHaveValue("");
  });

  /** Sanity: selecting a unique student should never render confirm-email. */
  it("does not render confirm email input when a unique student is selected (pickStudent else-branch)", async () => {
    renderAdd();
    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(2));

    const input = screen.getByPlaceholderText(/Start typing to search/i);
    await userEvent.click(input);
    const combo = getCombo(input);
    const list = await within(combo).findByRole("list");
    await act(async () => {
      fireEvent.mouseDown(within(list).getByText("Alice Brown"));
    });

    expect(
      screen.queryByPlaceholderText(/name@example\.com/i)
    ).not.toBeInTheDocument();
  });

  /**
   * onChange branch: after picking a duplicate, typing into the name field
   * should clear needEmail and confirmEmail (confirm input disappears).
   */
  it("typing in the name field after picking a duplicate clears needEmail & confirmEmail (onChange branch)", async () => {
    renderAdd();
    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(2));

    const nameInput = screen.getByPlaceholderText(/Start typing to search/i);
    await userEvent.click(nameInput);
    const combo = getCombo(nameInput);
    const list = await within(combo).findByRole("list");
    fireEvent.mouseDown(within(list).getAllByText("Chris Lee")[0]);

    const emailConfirm = await screen.findByPlaceholderText(
      /name@example\.com/i
    );
    await userEvent.type(emailConfirm, "temp@ex.com");

    // change the name field → onChange clears flags
    await userEvent.type(nameInput, " ");
    await waitFor(() =>
      expect(
        screen.queryByPlaceholderText(/name@example\.com/i)
      ).not.toBeInTheDocument()
    );
  });

  /**
   * Combined proof: (1) unique pick clears confirm; (2) duplicate then typing
   * clears confirm via onChange; (3) duplicate again shows empty confirm field.
   */
  it("covers both clear paths: pickStudent else-branch (unique) and input onChange (after duplicate)", async () => {
    renderAdd();
    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(2));

    const nameInput = screen.getByPlaceholderText(/Start typing to search/i);
    await userEvent.click(nameInput);

    // unique → else branch
    let combo = getCombo(nameInput);
    let list = await within(combo).findByRole("list");
    fireEvent.mouseDown(within(list).getByText("Alice Brown"));
    expect(
      screen.queryByPlaceholderText(/name@example\.com/i)
    ).not.toBeInTheDocument();

    // duplicate → needEmail true
    await userEvent.click(nameInput);
    await userEvent.clear(nameInput);
    await userEvent.type(nameInput, "Chris");
    combo = getCombo(nameInput);
    list = await within(combo).findByRole("list");
    fireEvent.mouseDown(within(list).getAllByText("Chris Lee")[0]);

    const emailConfirm = await screen.findByPlaceholderText(
      /name@example\.com/i
    );
    await userEvent.type(emailConfirm, "temp@ex.com");

    // name onChange → clears confirm
    await userEvent.type(nameInput, "x");
    await waitFor(() =>
      expect(
        screen.queryByPlaceholderText(/name@example\.com/i)
      ).not.toBeInTheDocument()
    );

    // duplicate again → confirm email reappears empty
    await userEvent.click(nameInput);
    await userEvent.clear(nameInput);
    await userEvent.type(nameInput, "Chris");
    combo = getCombo(nameInput);
    list = await within(combo).findByRole("list");
    fireEvent.mouseDown(within(list).getAllByText("Chris Lee")[1]);

    const emailConfirm2 = await screen.findByPlaceholderText(
      /name@example\.com/i
    );
    expect(emailConfirm2).toHaveValue("");
  });

  /* ---------------------------------------------------------------------------
   * Fallback-branch coverage (API returns undefined arrays & sparse fields)
   * ------------------------------------------------------------------------- */

  /**
   * API returns undefined for students and members:
   * Expected: internal fallbacks `(x || [])` kick in,
   * - No available students → input disabled with alternate placeholder
   * - Members list empty → renders empty-state card
   */
  it("covers fallbacks when API returns undefined for students and members (|| [] branches)", async () => {
    renderAddWithCustomAxiosGet({
      studentsData: undefined, // triggers (sRes.data?.students || [])
      membersData: undefined, // triggers (mRes.data || [])
    });

    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(2));

    // With no available students, the field is disabled and shows the alt placeholder
    const disabledInput = screen.getByPlaceholderText(
      /All students are already in this group\./i
    );
    expect(disabledInput).toBeDisabled();

    // No suggestion list present (input is disabled)
    expect(document.querySelector(".suggestion-list")).toBeNull();

    // Members empty-state should be rendered
    expect(
      screen.getByText(/No students in this group yet\./i)
    ).toBeInTheDocument();
  });

  /**
   * Sparse student object exercises `(firstName||"") (lastName||"") (email||"")`
   * mapping → "Unknown" name.
   * Expected: list shows "Unknown" and is selectable like normal data.
   */
  it('covers mapping fallbacks for missing first/last/email (|| "" → "Unknown")', async () => {
    // One sparse student to hit per-field fallbacks
    const sparse = [{ _id: "z1" }];

    renderAddWithCustomAxiosGet({
      studentsData: sparse, // hits mapping fallbacks
      membersData: [], // no members
    });

    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(2));

    const input = screen.getByPlaceholderText(/Start typing to search/i);
    await userEvent.click(input);

    const combo = getCombo(input);
    const list = await within(combo).findByRole("list");

    // Name should render as "Unknown" because both names are empty
    expect(within(list).getByText("Unknown")).toBeInTheDocument();
  });
});
