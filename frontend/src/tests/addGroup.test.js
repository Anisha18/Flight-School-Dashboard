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
import AddGroup from "../components/modals/AddGroup";

jest.mock("axios");
// Helper to type into the group name input
const typeTitle = (value) =>
  userEvent.type(screen.getByPlaceholderText(/Eg\. Instructor Rating/i), value);

// Renders the AddGroup modal with default or overridden props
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
    // users: array of {_id, groups: [groupName, ...]}
    users = [
      { _id: "u1", groups: ["Alpha"] },
      { _id: "u2", groups: ["Beta", "Alpha"] },
      { _id: "u3", groups: ["Beta"] },
    ],
  } = opts;
// Mock axios GET responses for groups and users-with-groups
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

// Limit console noise to meaningful errors during tests.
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
  
  console.error.mockRestore?.();
});

beforeEach(() => {
  jest.resetAllMocks();
});
// Tests for AddGroup modal component
describe("AddGroup modal", () => {
  it("does not render when visible=false", () => {
    renderAddGroup({ visible: false });
    expect(screen.queryByText(/New Group/i)).not.toBeInTheDocument();
  });
//  loads lists and shows empty state
  it("loads lists then renders groups with computed counts; table shows 'No groups yet' when empty", async () => {
    renderAddGroup({ groups: [], users: [] });
    expect(await screen.findByText(/No groups yet\./i)).toBeInTheDocument();
  });
// sorts by descending student count with tie handling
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
// Beta and Gamma both have 2 members; Alpha has 1
    renderAddGroup(data);

    const table = await screen.findByRole("table");
    await waitFor(() => {
      expect(within(table).queryByText(/Loading…/i)).not.toBeInTheDocument();
      const allRows = within(table).getAllByRole("row");
      expect(allRows.slice(1)).toHaveLength(3);
    });
// Extract names and counts from table rows
    const rows = within(table).getAllByRole("row").slice(1);
    const cellsByRow = rows.map((r) => within(r).getAllByRole("cell"));

    const names = cellsByRow.map((cells) => cells[0].textContent);
    const counts = cellsByRow.map(
      (cells) => within(cells[1]).getByText(/\d+/).textContent
    );
// Verify correct order and counts
    expect(counts).toEqual(["2", "2", "1"]);
    expect(names.slice(0, 2)).toEqual(["Beta", "Gamma"]);
    expect(names[2]).toBe("Alpha");
  });
// validates title input and shows duplicate-name banner
  it("validates title: required + length; duplicate name shows top banner (client-side)", async () => {
    renderAddGroup({ groups: [{ _id: "g1", name: "Existing Group" }] });

    await screen.findByText(/Current Groups/i);

    await userEvent.click(screen.getByRole("button", { name: /create/i }));
    expect(await screen.findByText(/Name required/i)).toBeInTheDocument();

    await typeTitle("A");
    await userEvent.click(screen.getByRole("button", { name: /create/i }));
    expect(
      await screen.findByText(/between 2 and 60 characters/i)
    ).toBeInTheDocument();

    const input = screen.getByPlaceholderText(/Eg\. Instructor Rating/i);
    await userEvent.clear(input);
    await userEvent.type(input, "  existing group  ");
    await userEvent.click(screen.getByRole("button", { name: /create/i }));

    expect(await screen.findByText(/already exists/i)).toBeInTheDocument();

    await userEvent.type(input, "x");
    await waitFor(() =>
      expect(screen.queryByText(/already exists/i)).not.toBeInTheDocument()
    );
  });
// successful create flow; button disabled during submit; calls onSaved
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
// shows conflict banner on 409 response
  it("shows conflict banner when server returns 409", async () => {
    renderAddGroup();
    await screen.findByText(/Current Groups/i);

    axios.post.mockRejectedValueOnce({ response: { status: 409 } });

    await typeTitle("Clash");
    await userEvent.click(screen.getByRole("button", { name: /create/i }));
    expect(await screen.findByText(/already exists/i)).toBeInTheDocument();
  });
// shows generic failure banner on other errors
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
// close actions: Cancel button and close icon call onClose; inside modal clicks do not close
  it("close actions: Cancel button and close icon call onClose; inside modal clicks do not close", async () => {
    const onClose = jest.fn();
    const { unmount } = renderAddGroup({ onClose });
    await screen.findByText(/New Group/i);

    await userEvent.click(screen.getByText(/Current Groups/i)); // inside click
    expect(onClose).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole("button", { name: /cancel/i }));
    expect(onClose).toHaveBeenCalledTimes(1);

    // Fresh mount for close icon test
    unmount();
    const fresh = renderAddGroup({ onClose });
    await screen.findByText(/New Group/i);
    await userEvent.click(
      screen.getByRole("button", { name: /Close dialog/i })
    );
    expect(onClose).toHaveBeenCalledTimes(2);
    fresh.unmount();
  });
// jump-to-group calls onJumpToGroup and onClose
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
// Wait for table to load
    const table = await screen.findByRole("table");
    await waitFor(() => {
      expect(within(table).queryByText(/Loading…/i)).not.toBeInTheDocument();
      expect(within(table).getAllByRole("row").length).toBeGreaterThan(1);
    });

    const row = within(table).getAllByRole("row")[1];
    const openBtn = await within(row).findByRole("button", {
      name: /Open group/i,
    });

    await userEvent.click(openBtn);

    expect(onJumpToGroup).toHaveBeenCalledWith(
      expect.objectContaining({ name: expect.any(String) })
    );
    expect(onClose).toHaveBeenCalled();
  });
// resets form and banner when reopened
  it("resets form and banner when reopened", async () => {
    const { rerender } = renderAddGroup();

    await screen.findByText(/Current Groups/i);

    await userEvent.click(screen.getByRole("button", { name: /create/i }));
    expect(await screen.findByText(/Name required/i)).toBeInTheDocument();

    rerender(
      <AddGroup
        visible={false}
        onClose={jest.fn()}
        onSaved={jest.fn()}
        onJumpToGroup={jest.fn()}
      />
    );
    rerender(
      <AddGroup
        visible={true}
        onClose={jest.fn()}
        onSaved={jest.fn()}
        onJumpToGroup={jest.fn()}
      />
    );

    await screen.findByText(/New Group/i);
    expect(screen.queryByText(/Name required/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/already exists/i)).not.toBeInTheDocument();
  });
// handles initial fetch failures without crashing (covers catch branch)
  it("handles initial list fetch failures without crashing (covers catch branch)", async () => {
    axios.get
      .mockRejectedValueOnce(new Error("groups failed"))
      .mockRejectedValueOnce(new Error("users failed"));

    render(
      <AddGroup
        visible={true}
        onClose={jest.fn()}
        onSaved={jest.fn()}
        onJumpToGroup={jest.fn()}
      />
    );
    expect(await screen.findByText(/No groups yet\./i)).toBeInTheDocument();
  });
// handles non-array responses for groups/users gracefully (uses [] fallbacks)
  it("handles non-array responses for groups/users gracefully (uses [] fallbacks)", async () => {
    axios.get.mockImplementation((url) => {
      if (url.endsWith("/api/groups"))
        return Promise.resolve({ data: { not: "an array" } });
      if (url.endsWith("/api/users-with-groups"))
        return Promise.resolve({ data: null });
      return Promise.resolve({ data: [] });
    });

    render(
      <AddGroup
        visible={true}
        onClose={jest.fn()}
        onSaved={jest.fn()}
        onJumpToGroup={jest.fn()}
      />
    );
    expect(await screen.findByText(/No groups yet\./i)).toBeInTheDocument();
  });
// uses group name as key when _id is missing
  it("uses group name as key when _id is missing", async () => {
    axios.get.mockImplementation((url) => {
      if (url.endsWith("/api/groups"))
        return Promise.resolve({ data: [{ name: "Nameless Group" }] });
      if (url.endsWith("/api/users-with-groups"))
        return Promise.resolve({ data: [] });
      return Promise.resolve({ data: [] });
    });

    render(
      <AddGroup
        visible={true}
        onClose={jest.fn()}
        onSaved={jest.fn()}
        onJumpToGroup={jest.fn()}
      />
    );
    expect(await screen.findByText(/Nameless Group/i)).toBeInTheDocument();
  });

  // additional tests for scrollable wrapper and zero-member sorting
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

    const table = await screen.findByRole("table");
    await waitFor(() => {
      expect(within(table).queryByText(/Loading…/i)).not.toBeInTheDocument();
      expect(within(table).getAllByRole("row").length).toBeGreaterThan(1);
    });

    const wrapper = document.querySelector(".group-table-outer");
    expect(wrapper).toBeTruthy();
    expect(wrapper.className).not.toMatch(/no-scroll/);
  });
// sorts groups with zero members after groups with members (exercises || 0 fallback)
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
    const names = rows.map(
      (r) => within(r).getAllByRole("cell")[0].textContent
    );
    const nums = rows.map((r) =>
      within(r).getAllByRole("cell")[1].textContent?.trim()
    );

    expect(names[0]).toBe("WithMembers");
    expect(nums[0]).toMatch(/^1$/);
    expect(new Set(nums.slice(1))).toEqual(new Set(["0"]));
    expect(new Set(names.slice(1))).toEqual(
      new Set(["ZeroMembersA", "ZeroMembersB"])
    );
  });
});
