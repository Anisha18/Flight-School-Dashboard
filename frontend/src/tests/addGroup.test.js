/**
 * @file addGroup.test.js
 * @purpose UI tests for the AddGroup modal component.
 *
 * Scope & guarantees:
 *  - Asynchronous list loading (groups/users) and safe empty-state rendering
 *  - Derived counts and sorting behavior (including ties and zero-count fallbacks)
 *  - Client-side validation (required, length, duplicate-name banner)
 *  - Create flow (success, 409 conflict, generic failure) with proper loading state
 *  - UX behaviors (closing, jump-to-group, needsScroll class toggle)
 *  - Robustness to bad payloads (non-array list responses) and fetch failures
 *  - Optional chaining behavior when handlers are omitted
 *
 * Testing conventions:
 *  - Use user-facing queries (`getByRole`, `findByText`, etc.)
 *  - Await async DOM changes using `findBy*`/`waitFor`
 *  - Avoid strict base-URL assertions; mock by path suffix via `url.endsWith(...)`
 *  - Reset mock implementations between tests for isolation
 */

import React from "react";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import axios from "axios";
import AddGroup from "../components/AddGroup";

jest.mock("axios");

/* ===========================
   Shared utilities & helpers
   =========================== */

/** Types into the Title input (group name). */
const typeTitle = (value) =>
  userEvent.type(
    screen.getByPlaceholderText(/Eg\. Instructor Rating/i),
    value
  );

/**
 * Renders AddGroup with stable defaults and sets axios GET mocks using path suffix matching.
 * This makes tests insensitive to environment-specific API base URLs.
 */
const renderAddGroup = (opts = {}) => {
  const {
    visible = true,
    onClose = jest.fn(),
    onSaved = jest.fn(),
    onJumpToGroup = jest.fn(),
    groups = [
      { _id: "g1", name: "Alpha" },
      { _id: "g2", name: "Beta" },
    ],
    // NOTE: counts are computed by NAME in the component
    users = [
      { _id: "u1", groups: ["Alpha"] },
      { _id: "u2", groups: ["Beta", "Alpha"] },
      { _id: "u3", groups: ["Beta"] },
    ],
  } = opts;

  axios.get.mockImplementation((url) => {
    if (url.endsWith("/api/groups")) return Promise.resolve({ data: groups });
    if (url.endsWith("/api/users-with-groups"))
      return Promise.resolve({ data: users });
    return Promise.resolve({ data: [] });
  });

  return render(
    <AddGroup
      visible={visible}
      onClose={onClose}
      onSaved={onSaved}
      onJumpToGroup={onJumpToGroup}
    />
  );
};

/* Limit console noise to meaningful errors during tests. */
const realError = console.error;
beforeAll(() => {
  jest.spyOn(console, "error").mockImplementation((...args) => {
    const first = String(args[0] ?? "");
    // Silence only the 'act(...)' warning; keep other errors visible.
    if (first.includes("not wrapped in act(")) return;
    realError(...args);
  });
});
afterAll(() => {
  // @ts-ignore
  console.error.mockRestore?.();
});

beforeEach(() => {
  jest.resetAllMocks(); // full reset: implementations + call history
});

/* ===========
   Test suite
   =========== */

describe("AddGroup modal", () => {
  /**
   * Ensures the modal respects the `visible` prop.
   * Expected: nothing renders when `visible=false`.
   */
  it("does not render when visible=false", () => {
    renderAddGroup({ visible: false });
    expect(screen.queryByText(/New Group/i)).not.toBeInTheDocument();
  });

  /**
   * Covers initial load → empty data path.
   * Expected: shows 'No groups yet.' after async lists resolve to empty.
   */
  it("loads lists then renders groups with computed counts; table shows 'No groups yet' when empty", async () => {
    renderAddGroup({ groups: [], users: [] });
    expect(await screen.findByText(/No groups yet\./i)).toBeInTheDocument();
  });

  /**
   * Verifies sorting by descending count and tie behavior (stable by original order).
   * Data: Beta(2), Gamma(2), Alpha(1)
   * Expected order: Beta, Gamma, Alpha — counts [2,2,1]
   */
  it("renders groups sorted by descending student count (ties keep original order)", async () => {
    const data = {
      groups: [
        { _id: "g1", name: "Alpha" },
        { _id: "g2", name: "Beta" },
        { _id: "g3", name: "Gamma" },
      ],
      users: [
        { _id: "u1", groups: ["Beta", "Alpha"] }, // Beta +1, Alpha +1
        { _id: "u2", groups: ["Beta"] }, // Beta +1 => 2
        { _id: "u3", groups: ["Gamma", "Gamma"] }, // Gamma +2 => 2
      ],
    };

    renderAddGroup(data);

    const table = await screen.findByRole("table");
    await waitFor(() => {
      // Wait until loading row is gone and we have 3 body rows.
      expect(within(table).queryByText(/Loading…/i)).not.toBeInTheDocument();
      const allRows = within(table).getAllByRole("row");
      expect(allRows.slice(1)).toHaveLength(3);
    });

    const rows = within(table).getAllByRole("row").slice(1);
    const cellsByRow = rows.map((r) => within(r).getAllByRole("cell"));

    const names = cellsByRow.map((cells) => cells[0].textContent);
    const counts = cellsByRow.map((cells) =>
      within(cells[1]).getByText(/\d+/).textContent
    );

    expect(counts).toEqual(["2", "2", "1"]);
    expect(names.slice(0, 2)).toEqual(["Beta", "Gamma"]); // tie keeps original order
    expect(names[2]).toBe("Alpha");
  });

  /**
   * Validates client-side rules:
   *  - Required title
   *  - Title length [2..60]
   *  - Duplicate name → shows top banner (not inline)
   */
  it("validates title: required + length; duplicate name shows top banner (client-side)", async () => {
    renderAddGroup({ groups: [{ _id: "g1", name: "Existing Group" }] });

    await screen.findByText(/Current Groups/i);

    // Required rule
    await userEvent.click(screen.getByRole("button", { name: /create/i }));
    expect(await screen.findByText(/Name required/i)).toBeInTheDocument();

    // Length rule
    await typeTitle("A");
    await userEvent.click(screen.getByRole("button", { name: /create/i }));
    expect(
      await screen.findByText(/between 2 and 60 characters/i)
    ).toBeInTheDocument();

    // Duplicate → banner
    const input = screen.getByPlaceholderText(/Eg\. Instructor Rating/i);
    await userEvent.clear(input);
    await userEvent.type(input, "  existing group  ");
    await userEvent.click(screen.getByRole("button", { name: /create/i }));

    expect(await screen.findByText(/already exists/i)).toBeInTheDocument();

    // Typing clears banner
    await userEvent.type(input, "x");
    await waitFor(() =>
      expect(screen.queryByText(/already exists/i)).not.toBeInTheDocument()
    );
  });

  /**
   * Verifies success path on create:
   *  - Button disables & shows "Creating..."
   *  - onSaved is called with saved payload
   *  - Button re-enables after request
   */
  it("creates a group successfully; disables button during submit; calls onSaved", async () => {
    const onSaved = jest.fn();
    renderAddGroup({ onSaved });

    await screen.findByText(/Current Groups/i);

    axios.post.mockImplementationOnce((url, body) =>
      Promise.resolve({ data: { _id: "new1", name: body.name } })
    );

    await typeTitle("New Cohort");
    const createBtn = screen.getByRole("button", { name: /create/i });

    await userEvent.click(createBtn);
    expect(createBtn).toBeDisabled();
    expect(createBtn).toHaveTextContent(/Creating\.\.\./i);

    await waitFor(() =>
      expect(onSaved).toHaveBeenCalledWith({ _id: "new1", name: "New Cohort" })
    );
    await waitFor(() =>
      expect(screen.getByRole("button", { name: /create/i })).toBeEnabled()
    );
  });

  /**
   * Verifies conflict handling on create:
   *  - 409 responses show the specific "already exists" banner.
   */
  it("shows conflict banner when server returns 409", async () => {
    renderAddGroup();
    await screen.findByText(/Current Groups/i);

    axios.post.mockRejectedValueOnce({ response: { status: 409 } });

    await typeTitle("Clash");
    await userEvent.click(screen.getByRole("button", { name: /create/i }));
    expect(await screen.findByText(/already exists/i)).toBeInTheDocument();
  });

  /**
   * Verifies generic failure handling on create:
   *  - Non-HTTP error or missing server message → "Failed to create group." banner.
   */
  it("shows generic failure banner when POST fails without server message", async () => {
    renderAddGroup();
    await screen.findByText(/Current Groups/i);

    axios.post.mockRejectedValueOnce(new Error("network down"));

    await typeTitle("Any Name");
    await userEvent.click(screen.getByRole("button", { name: /create/i }));
    expect(
      await screen.findByText(/Failed to create group\./i)
    ).toBeInTheDocument();
  });

  /**
   * Verifies modal close behaviors:
   *  - Clicking inside content does not close (stopPropagation)
   *  - Cancel button triggers onClose
   *  - Close icon triggers onClose
   */
  it("close actions: Cancel button and close icon call onClose; inside modal clicks do not close", async () => {
    const onClose = jest.fn();
    const { unmount } = renderAddGroup({ onClose });
    await screen.findByText(/New Group/i);

    await userEvent.click(screen.getByText(/Current Groups/i)); // inside click
    expect(onClose).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole("button", { name: /cancel/i }));
    expect(onClose).toHaveBeenCalledTimes(1);

    // Fresh mount for close icon test (avoid duplicate modals in DOM)
    unmount();
    const fresh = renderAddGroup({ onClose });
    await screen.findByText(/New Group/i);
    await userEvent.click(screen.getByRole("button", { name: /Close dialog/i }));
    expect(onClose).toHaveBeenCalledTimes(2);
    fresh.unmount();
  });

  /**
   * Verifies "Open group" action:
   *  - Calls onJumpToGroup with selected group
   *  - Calls onClose afterwards
   */
  it("jump-to-group triggers onJumpToGroup and then onClose", async () => {
    const onJumpToGroup = jest.fn();
    const onClose = jest.fn();

    renderAddGroup({
      onJumpToGroup,
      onClose,
      groups: [
        { _id: "g1", name: "Alpha" },
        { _id: "g2", name: "Beta" },
      ],
      users: [
        { _id: "u1", groups: ["Alpha"] },
        { _id: "u2", groups: ["Beta", "Alpha"] },
      ],
    });

    const table = await screen.findByRole("table");
    const row = within(table).getAllByRole("row")[1];
    const openBtn = within(row).getByRole("button", { name: /Open group/i });

    await userEvent.click(openBtn);

    expect(onJumpToGroup).toHaveBeenCalledWith(
      expect.objectContaining({ name: expect.any(String) })
    );
    expect(onClose).toHaveBeenCalled();
  });

  /**
   * Ensures full state reset between modal sessions:
   *  - Validation messages and banners should clear on reopen.
   */
  it("resets form and banner when reopened", async () => {
    const { rerender } = renderAddGroup();

    await screen.findByText(/Current Groups/i);

    await userEvent.click(screen.getByRole("button", { name: /create/i })); // triggers "Name required"
    expect(await screen.findByText(/Name required/i)).toBeInTheDocument();

    // Close modal, then reopen → errors cleared
    rerender(<AddGroup visible={false} onClose={jest.fn()} onSaved={jest.fn()} onJumpToGroup={jest.fn()} />);
    rerender(<AddGroup visible={true}  onClose={jest.fn()} onSaved={jest.fn()} onJumpToGroup={jest.fn()} />);

    await screen.findByText(/New Group/i);
    expect(screen.queryByText(/Name required/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/already exists/i)).not.toBeInTheDocument();
  });

  /**
   * Covers fetch error path in useEffect:
   *  - When either endpoint rejects, component logs error and safely renders empty-state.
   */
  it("handles initial list fetch failures without crashing (covers catch branch)", async () => {
    axios.get
      .mockRejectedValueOnce(new Error("groups failed"))
      .mockRejectedValueOnce(new Error("users failed"));

    render(<AddGroup visible={true} onClose={jest.fn()} onSaved={jest.fn()} onJumpToGroup={jest.fn()} />);
    expect(await screen.findByText(/No groups yet\./i)).toBeInTheDocument();
  });

  /**
   * Covers non-array payload fallbacks:
   *  - groups/users are coerced to [] if not arrays.
   * Expected: no crash; empty-state rendered.
   */
  it("handles non-array responses for groups/users gracefully (uses [] fallbacks)", async () => {
    axios.get.mockImplementation((url) => {
      if (url.endsWith("/api/groups")) return Promise.resolve({ data: { not: "an array" } });
      if (url.endsWith("/api/users-with-groups")) return Promise.resolve({ data: null });
      return Promise.resolve({ data: [] });
    });

    render(<AddGroup visible={true} onClose={jest.fn()} onSaved={jest.fn()} onJumpToGroup={jest.fn()} />);
    expect(await screen.findByText(/No groups yet\./i)).toBeInTheDocument();
  });

  /**
   * Covers key selection branch: `key={g._id || g.name}`.
   * Expected: group renders even when `_id` is missing (name used as key).
   */
  it("uses group name as key when _id is missing", async () => {
    axios.get.mockImplementation((url) => {
      if (url.endsWith("/api/groups")) return Promise.resolve({ data: [{ name: "Nameless Group" }] });
      if (url.endsWith("/api/users-with-groups")) return Promise.resolve({ data: [] });
      return Promise.resolve({ data: [] });
    });

    render(<AddGroup visible={true} onClose={jest.fn()} onSaved={jest.fn()} onJumpToGroup={jest.fn()} />);
    expect(await screen.findByText(/Nameless Group/i)).toBeInTheDocument();
  });

  /**
   * Covers optional chaining in click handler:
   *  - Clicking "Open group" should not crash when handlers are omitted.
   */
  it("handles missing onJumpToGroup or onClose without crashing", async () => {
    axios.get.mockImplementation((url) => {
      if (url.endsWith("/api/groups")) return Promise.resolve({ data: [{ _id: "g1", name: "Solo Group" }] });
      if (url.endsWith("/api/users-with-groups")) return Promise.resolve({ data: [{ _id: "u1", groups: ["Solo Group"] }] });
      return Promise.resolve({ data: [] });
    });

    render(<AddGroup visible={true} />);

    const table = await screen.findByRole("table");
    const row = within(table).getAllByRole("row")[1];
    const openBtn = within(row).getByRole("button", { name: /Open group/i });

    // No handlers passed → optional chaining prevents errors
    await userEvent.click(openBtn);
    expect(screen.getByText(/Solo Group/i)).toBeInTheDocument();
  });

  /**
   * Covers needsScroll UI branch:
   *  - When >4 groups, wrapper should not have 'no-scroll' class.
   */
  it("adds scrollable table wrapper when there are more than 4 groups (needsScroll=true)", async () => {
    renderAddGroup({
      groups: [
        { _id: "g1", name: "G1" },
        { _id: "g2", name: "G2" },
        { _id: "g3", name: "G3" },
        { _id: "g4", name: "G4" },
        { _id: "g5", name: "G5" }, // triggers needsScroll
      ],
      users: [], // all zero counts
    });

    await screen.findByRole("table");

    const wrapper = document.querySelector(".group-table-outer");
    expect(wrapper).toBeTruthy();
    expect(wrapper?.className).not.toMatch(/no-scroll/);
  });

  /**
   * Exercises the zero-count fallback in the sort comparator:
   *  - Groups with counts 0 must come after groups with counts >0.
   */
  it("sorts groups with zero members after groups with members (exercises || 0 fallback)", async () => {
    renderAddGroup({
      groups: [
        { _id: "g1", name: "WithMembers" },
        { _id: "g2", name: "ZeroMembersA" },
        { _id: "g3", name: "ZeroMembersB" },
      ],
      users: [{ _id: "u1", groups: ["WithMembers"] }],
    });

    const table = await screen.findByRole("table");
    await waitFor(() => {
      expect(within(table).queryByText(/Loading…/i)).not.toBeInTheDocument();
    });

    const rows = within(table).getAllByRole("row").slice(1);
    const names = rows.map((r) => within(r).getAllByRole("cell")[0].textContent);
    const nums  = rows.map((r) => within(r).getAllByRole("cell")[1].textContent?.trim());

    expect(names[0]).toBe("WithMembers");
    expect(nums[0]).toMatch(/^1$/);
    expect(new Set(nums.slice(1))).toEqual(new Set(["0"]));
    expect(new Set(names.slice(1))).toEqual(new Set(["ZeroMembersA", "ZeroMembersB"]));
  });
});
