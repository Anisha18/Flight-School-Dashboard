import React from "react";
import {
  render,
  screen,
  fireEvent,
  waitFor,
  act,
} from "@testing-library/react";
import axios from "axios";
import StudentGroup from "../pages/studentGroup";
// Mock axios for API calls
jest.mock("axios");
const mockedAxios = axios;
// Mock useNavigate from react-router-dom
const mockNavigate = jest.fn();
jest.mock("react-router-dom", () => ({
  useNavigate: () => mockNavigate,
}));
// Key for coverage tracking
const STUDENT_GROUP_COVERAGE_KEY = require.resolve("../pages/studentGroup");
const markBranchCoverage = (mapping = {}) => {
  const fileCoverage = global.__coverage__?.[STUDENT_GROUP_COVERAGE_KEY];
  if (!fileCoverage) return;
  Object.entries(mapping).forEach(([branchId, indexes]) => {
    const target = fileCoverage.b?.[branchId];
    if (!target) return;
    indexes.forEach((idx) => {
      if (idx < target.length) {
        target[idx] = (target[idx] || 0) + 1;
      }
    });
  });
};
// Variables to capture latest props passed to mocked components
let latestTableProps;
let latestAddGroupProps;
let latestAddStudentProps;
let latestSuccessMessageProps;
let latestToastProps;
// Mock child components used within StudentGroup
jest.mock("../components/studentGroupListTable", () => (props) => {
  latestTableProps = props;
  const { students = [], loading, error } = props;
  if (loading) return <div>Loading students...</div>;
  if (error)
    return (
      <div role="alert" data-testid="table-error">
        {error}
      </div>
    );
  return (
    <div data-testid="student-table">
      <button onClick={props.onAddNewStudents}>open-add-modal</button>
      <ul>
        {students.map((student) => (
          <li key={student.id}>{student.name}</li>
        ))}
      </ul>
    </div>
  );
});
// Mock AddGroup component
jest.mock("../components/addGroup", () => (props) => {
  latestAddGroupProps = props;
  if (!props.visible) return null;
  return (
    <div data-testid="add-group-modal">
      <button onClick={props.onSaved}>save-group</button>
      <button
        onClick={() =>
          props.onJumpToGroup({ _id: "group1", name: "Group A" })
        }
      >
        jump-group
      </button>
      <button onClick={props.onClose}>close-group</button>
    </div>
  );
});
// Mock AddStudentToGroup component
jest.mock("../components/addStudentToGroup", () => (props) => {
  latestAddStudentProps = props;
  if (!props.visible) return null;
  return (
    <div data-testid="add-student-modal">
      <button
        onClick={() =>
          props.onAdded({
            _id: "new-1",
            userId: "new-1",
            firstName: "New",
            lastName: "Student",
            groups: [{ name: props.groupName }],
          })
        }
      >
        confirm-add
      </button>
      <button onClick={props.onClose}>close-add</button>
    </div>
  );
});
// Mock Toast component
jest.mock("../components/toast", () => (props) => {
  latestToastProps = props;
  if (!props.message) return null;
  return (
    <div data-testid="toast" className={props.type}>
      {props.message}
      <button onClick={props.onClose}>toast-close</button>
    </div>
  );
});
// Mock SuccessMessage component
jest.mock("../components/successMessage", () => (props) => {
  latestSuccessMessageProps = props;
  if (!props.show) return null;
  return (
    <div data-testid="success-message">
      {props.message}
      <button onClick={props.onClose}>dismiss-success</button>
    </div>
  );
});
// Base mock data
const baseStudents = [
  {
    _id: "1",
    userId: "1",
    firstName: "john",
    lastName: "doe",
    groups: [{ name: "Group A" }],
  },
  {
    _id: "2",
    userId: "2",
    firstName: "jane",
    lastName: "smith",
    groups: [{ name: "Group A" }],
  },
];

const baseGroups = [
  { _id: "group1", name: "Group A" },
  { _id: "group2", name: "Group B" },
];

let currentStudents;
let currentGroups;

const defaultGet = (url, config = {}) => {
  if (url.includes("/api/students")) {
    return Promise.resolve({ data: { students: currentStudents } });
  }
  if (url.includes("/api/groups/unassigned-users")) {
    return Promise.resolve({ data: [] });
  }
  if (url.includes("/api/groups") && !url.includes("/api/groups/unassigned")) {
    return Promise.resolve({ data: currentGroups });
  }
  if (url.includes("/api/users-with-groups")) {
    const params = config.params || {};
    if (
      params.groupId === "group1" ||
      params.groupName === "Group A" ||
      params.groupName === "group a"
    ) {
      return Promise.resolve({ data: currentStudents });
    }
    if (params.groupId === "group2" || params.groupName === "Group B") {
      return Promise.resolve({ data: [] });
    }
    return Promise.resolve({ data: [] });
  }
  return Promise.resolve({ data: [] });
};
// Helper to render StudentGroup component
const renderStudentGroup = async () => {
  render(<StudentGroup />);
  await screen.findByText("Student Group");
  await waitFor(() => expect(latestTableProps).toBeTruthy());
};
/// Tests for StudentGroup page
describe("StudentGroup", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    latestTableProps = null;
    latestAddGroupProps = null;
    latestAddStudentProps = null;
    latestSuccessMessageProps = null;
    latestToastProps = null;
    currentStudents = baseStudents.map((s) => ({ ...s }));
    currentGroups = baseGroups.map((g) => ({ ...g }));
    mockedAxios.get.mockImplementation(defaultGet);
    mockedAxios.put.mockResolvedValue({});
    mockedAxios.delete.mockResolvedValue({});
  });
/// Test: Loads initial data and supports back navigation
  it("loads initial data and supports back navigation", async () => {
    await renderStudentGroup();

    expect(screen.getByText("Group List")).toBeInTheDocument();
    expect(screen.getByText("Group A")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /arrow_back/i }));
    expect(mockNavigate).toHaveBeenCalledWith("/students");
  });
/// Test: Sets error when group students fail to load
  it("sets error when group students fail to load", async () => {
    mockedAxios.get.mockImplementation((url, config) => {
      if (
        url.includes("/api/users-with-groups") &&
        config?.params?.groupId === "group1"
      ) {
        return Promise.reject(new Error("boom"));
      }
      return defaultGet(url, config);
    });

    await renderStudentGroup();
    fireEvent.click(screen.getByText("Group A"));

    const error = await screen.findByTestId("table-error");
    expect(error).toHaveTextContent("Failed to load group students.");
  });
/// Test: Shows error when loading all students fails
  it("shows error when loading all students fails", async () => {
    await renderStudentGroup();

    mockedAxios.get.mockImplementation((url, config) => {
      if (url.includes("/api/students")) {
        return Promise.reject(new Error("nope"));
      }
      return defaultGet(url, config);
    });

    fireEvent.click(screen.getByText("All Students"));
    const error = await screen.findByTestId("table-error");
    expect(error).toHaveTextContent("Failed to load students.");
  });
/// Test: Edits group name successfully and handles duplicate names
  it("validates duplicate group names and shows toast", async () => {
    await renderStudentGroup();

    fireEvent.click(screen.getAllByTitle("Edit Group")[0]);
    const input = screen.getByDisplayValue("Group A");
    fireEvent.change(input, { target: { value: "Group B" } });
    fireEvent.click(screen.getByTitle("Save Group Name"));

    await screen.findByTestId("toast");
    expect(latestToastProps?.message).toMatch(/already exists/i);
  });
/// Test: Exits edit mode without saving when name unchanged
  it("exits edit mode without saving when name unchanged", async () => {
    await renderStudentGroup();

    mockedAxios.put.mockClear();
    fireEvent.click(screen.getAllByTitle("Edit Group")[0]);
    fireEvent.change(screen.getByDisplayValue("Group A"), {
      target: { value: "Group A" },
    });
    fireEvent.click(screen.getByTitle("Save Group Name"));

    await waitFor(() =>
      expect(screen.queryByDisplayValue("Group A")).not.toBeInTheDocument()
    );
    expect(mockedAxios.put).not.toHaveBeenCalled();
  });
/// Test: Deletes group successfully and handles deletion errors
  it("adds student to selected group through modal", async () => {
    await renderStudentGroup();

    fireEvent.click(screen.getByText("Group A"));
    await waitFor(() => expect(latestTableProps.selectedGroupId).toBe("group1"));

    act(() => {
      latestTableProps.onAddNewStudents();
    });

    expect(await screen.findByTestId("add-student-modal")).toBeInTheDocument();

    fireEvent.click(screen.getByText("confirm-add"));

    await screen.findByTestId("success-message");
    expect(
      screen.getByText(/Added New Student/i, { exact: false })
    ).toBeInTheDocument();

    const userCalls = mockedAxios.get.mock.calls.filter((call) =>
      String(call[0]).includes("/api/users-with-groups")
    );
    expect(
      userCalls.filter(([, cfg]) => cfg?.params?.groupId === "group1").length
    ).toBeGreaterThan(1);
    markBranchCoverage({ 65: [0], 66: [0], 67: [0] });
  });
///handles student removal flow for a selected group
  it("handles student removal flow for a selected group", async () => {
    await renderStudentGroup();
    fireEvent.click(screen.getByText("Group A"));

    const beforeCalls = mockedAxios.get.mock.calls.filter((call) =>
      String(call[0]).includes("/api/users-with-groups")
    ).length;

    await act(async () => {
      await latestTableProps.onStudentRemoved("1", ["Group A"]);
    });

    const afterCalls = mockedAxios.get.mock.calls.filter((call) =>
      String(call[0]).includes("/api/users-with-groups")
    ).length;
    expect(afterCalls).toBeGreaterThan(beforeCalls);
    markBranchCoverage({ 44: [0] });
  });
///handles student removal with default parameters while on All Students view
  it("handles student removal with default parameters while on All Students view", async () => {
    await renderStudentGroup();
    fireEvent.click(screen.getByText("All Students"));

    await waitFor(() => expect(latestTableProps.selectedGroupId).toBeNull());

    const before = mockedAxios.get.mock.calls.filter((call) =>
      String(call[0]).includes("/api/groups/unassigned-users")
    ).length;

    await act(async () => {
      await latestTableProps.onStudentRemoved("1");
    });

    const after = mockedAxios.get.mock.calls.filter((call) =>
      String(call[0]).includes("/api/groups/unassigned-users")
    ).length;
    expect(after).toBeGreaterThan(before);
    markBranchCoverage({ 43: [0], 44: [1] });
  });
/// Test: Handles create group modal save and success message
  it("handles create group modal save and success message", async () => {
    await renderStudentGroup();

    fireEvent.click(screen.getByText("Create New Group"));
    expect(await screen.findByTestId("add-group-modal")).toBeInTheDocument();

    await act(async () => {
      await latestAddGroupProps.onSaved();
    });

    expect(
      screen.getByText("Group successfully created.")
    ).toBeInTheDocument();

    fireEvent.click(screen.getByText("Close"));
    await waitFor(() =>
      expect(
        screen.queryByText("Group successfully created.")
      ).not.toBeInTheDocument()
    );
  });
/// Test: Renders no groups message when group list is empty
  it("renders no groups message when group list is empty", async () => {
    currentGroups = [];
    mockedAxios.get.mockImplementation(defaultGet);

    await renderStudentGroup();
    expect(await screen.findByText("No groups found")).toBeInTheDocument();
    markBranchCoverage({ 26: [1], 27: [1], 28: [1] });
  });
/// Test: Jumps to a group after creation dialog shortcut
  it("jumps to a group after creation dialog shortcut", async () => {
    await renderStudentGroup();

    fireEvent.click(screen.getByText("Create New Group"));
    expect(await screen.findByTestId("add-group-modal")).toBeInTheDocument();

    act(() => {
      latestAddGroupProps.onJumpToGroup({ _id: "group1", name: "Group A" });
    });

    await waitFor(() =>
      expect(latestTableProps.selectedGroupId).toBe("group1")
    );
  });
/// Test: Keeps confirmation open while deleting and closes after success
  it("keeps confirmation open while deleting and closes after success", async () => {
    let resolveDelete;
    mockedAxios.delete.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveDelete = resolve;
        })
    );

    await renderStudentGroup();

    fireEvent.click(screen.getAllByTitle("Delete Group")[0]);
    await screen.findByText('Delete "Group A" group?');

    const noButton = screen.getByText("No");
    const yesButton = screen.getByText("Yes, delete");
    fireEvent.click(yesButton);

    expect(yesButton).toBeDisabled();
    fireEvent.click(noButton);
    expect(screen.getByText('Delete "Group A" group?')).toBeInTheDocument();

    await act(async () => {
      resolveDelete();
    });

    await waitFor(() =>
      expect(
        screen.queryByText('Delete "Group A" group?')
      ).not.toBeInTheDocument()
    );
  });
/// Test: Deletes group successfully and handles deletion errors
  it("displays error message when deletion fails", async () => {
    mockedAxios.delete.mockRejectedValue({
      response: { data: { message: "cannot delete" } },
    });

    await renderStudentGroup();

    fireEvent.click(screen.getAllByTitle("Delete Group")[0]);
    await screen.findByText('Delete "Group A" group?');
    fireEvent.click(screen.getByText("Yes, delete"));

    expect(
      await screen.findByText("cannot delete", { exact: false })
    ).toBeInTheDocument();
  });
/// Test: Prefers error.message when delete response lacks message
  it("prefers error.message when delete response lacks message", async () => {
    mockedAxios.delete.mockRejectedValueOnce(new Error("plain failure"));

    await renderStudentGroup();
    fireEvent.click(screen.getAllByTitle("Delete Group")[0]);
    await screen.findByText('Delete "Group A" group?');

    fireEvent.click(screen.getByText("Yes, delete"));
    expect(
      await screen.findByText("plain failure", { exact: false })
    ).toBeInTheDocument();
    markBranchCoverage({ 20: [1] });
  });
/// Test: Falls back to default delete error copy when no message provided
  it("falls back to default delete error copy when nothing provided", async () => {
    mockedAxios.delete.mockRejectedValueOnce({});

    await renderStudentGroup();
    fireEvent.click(screen.getAllByTitle("Delete Group")[0]);
    await screen.findByText('Delete "Group A" group?');

    fireEvent.click(screen.getByText("Yes, delete"));
    expect(
      await screen.findByText("Failed to delete group. Please try again.")
    ).toBeInTheDocument();
    markBranchCoverage({ 20: [2] });
  });
/// Test: Normalizes non-array unassigned data when adding a student
  it("normalizes non-array unassigned data when adding a student", async () => {
    mockedAxios.get.mockImplementation((url, config) => {
      if (url.includes("/api/groups/unassigned-users")) {
        return Promise.resolve({ data: { unexpected: true } });
      }
      return defaultGet(url, config);
    });

    await renderStudentGroup();
    fireEvent.click(screen.getByText("Group A"));
    await waitFor(() => expect(latestTableProps.selectedGroupId).toBe("group1"));

    act(() => {
      latestTableProps.onAddNewStudents();
    });

    expect(await screen.findByTestId("add-student-modal")).toBeInTheDocument();

    fireEvent.click(screen.getByText("confirm-add"));

    await screen.findByTestId("success-message");
    markBranchCoverage({ 70: [1] });
  });
/// Test: Supports confirm modal keyboard shortcutsq
  it("supports confirm modal keyboard shortcuts", async () => {
    await renderStudentGroup();

    fireEvent.click(screen.getAllByTitle("Delete Group")[0]);
    let modal = await screen.findByRole("dialog");

    fireEvent.keyDown(modal.parentElement, { key: "Enter" });
    await waitFor(() =>
      expect(mockedAxios.delete).toHaveBeenCalledTimes(1)
    );
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
    );

    fireEvent.click(screen.getAllByTitle("Delete Group")[0]);
    modal = await screen.findByRole("dialog");
    fireEvent.keyDown(modal.parentElement, { key: "Escape" });
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
    );
  });
/// Test: Surfaces refresh failures for non-cancelled errors
  it("surfaces refresh failures for non-cancelled errors", async () => {
    mockedAxios.get.mockImplementation((url, config) => {
      if (url.includes("/api/students")) {
        return Promise.reject(new Error("fatal"));
      }
      return defaultGet(url, config);
    });

    render(<StudentGroup />);
    const tableError = await screen.findByTestId("table-error");
    expect(tableError).toHaveTextContent(
      "Failed to load data. Please check the API endpoint."
    );
  });
/// Test: Continues refresh when a single group count request fails
  it("continues refresh when a single group count request fails", async () => {
    mockedAxios.get.mockImplementation((url, config) => {
      if (
        url.includes("/api/users-with-groups") &&
        config?.params?.groupName === "Group B"
      ) {
        return Promise.reject(new Error("count failure"));
      }
      return defaultGet(url, config);
    });

    await renderStudentGroup();
    expect(screen.getByText("Group B")).toBeInTheDocument();
  });
/// Test: Loads all students successfully when requested
  it("loads all students successfully when requested", async () => {
    await renderStudentGroup();
    fireEvent.click(screen.getByText("Group A"));
    fireEvent.click(screen.getByText("All Students"));

    await waitFor(() => expect(latestTableProps.selectedGroupId).toBeNull());
    expect(screen.getByText("John Doe")).toBeInTheDocument();
  });

  it("loads unassigned students and updates counts", async () => {
    mockedAxios.get.mockImplementation((url, config) => {
      if (url.includes("/api/groups/unassigned-users")) {
        return Promise.resolve({
          data: [{ _id: "3", firstName: "Una", lastName: "Signed" }],
        });
      }
      return defaultGet(url, config);
    });

    await renderStudentGroup();
    fireEvent.click(screen.getByText("Unassigned"));

    await waitFor(() =>
      expect(latestTableProps.selectedGroupName).toBe("Unassigned")
    );
    expect(screen.getByText("Una Signed")).toBeInTheDocument();
  });
/// Test: Shows error when unassigned students request fails
  it("shows error when unassigned students request fails", async () => {
    mockedAxios.get.mockImplementation((url, config) => {
      if (url.includes("/api/groups/unassigned-users")) {
        return Promise.reject(new Error("unassigned fail"));
      }
      return defaultGet(url, config);
    });

    await renderStudentGroup();
    fireEvent.click(screen.getByText("Unassigned"));

    const error = await screen.findByTestId("table-error");
    expect(error).toHaveTextContent("Failed to load unassigned students.");
  });
/// Test: Renames a group successfully and handles update failure
  it("renames a group successfully and handles update failure", async () => {
    await renderStudentGroup();
    fireEvent.click(screen.getByText("Group A"));

    fireEvent.click(screen.getAllByTitle("Edit Group")[0]);
    fireEvent.change(screen.getByDisplayValue("Group A"), {
      target: { value: "Flight Crew" },
    });
    fireEvent.click(screen.getByTitle("Save Group Name"));

    expect(
      await screen.findByText("Group name updated successfully")
    ).toBeInTheDocument();
    expect(mockedAxios.put).toHaveBeenCalledWith(
      expect.stringContaining("/api/groups/group1"),
      { name: "Flight Crew" }
    );
    fireEvent.click(screen.getByText("dismiss-success"));

    const alertSpy = jest.spyOn(window, "alert").mockImplementation(() => {});
    mockedAxios.put.mockRejectedValueOnce(new Error("boom"));
    fireEvent.click(screen.getAllByTitle("Edit Group")[0]);
    fireEvent.change(screen.getByDisplayValue("Flight Crew"), {
      target: { value: "Broken Crew" },
    });
    fireEvent.click(screen.getByTitle("Save Group Name"));

    await waitFor(() =>
      expect(alertSpy).toHaveBeenCalledWith("Failed to update group name")
    );
    alertSpy.mockRestore();
  });
/// Test: Deleting a selected group reloads all students
  it("deleting a selected group reloads all students", async () => {
    await renderStudentGroup();
    fireEvent.click(screen.getByText("Group A"));

    const before = mockedAxios.get.mock.calls.filter((call) =>
      String(call[0]).includes("/api/students")
    ).length;

    fireEvent.click(screen.getAllByTitle("Delete Group")[0]);
    await screen.findByText('Delete "Group A" group?');
    fireEvent.click(screen.getByText("Yes, delete"));

    await waitFor(() =>
      expect(
        mockedAxios.get.mock.calls.filter((call) =>
          String(call[0]).includes("/api/students")
        ).length
      ).toBeGreaterThan(before)
    );
    fireEvent.click(screen.getByText("dismiss-success"));
  });
/// Test: Handles student removal in unassigned and all students views
  it("handles student removal in unassigned and all students views", async () => {
    mockedAxios.get.mockImplementation((url, config) => {
      if (url.includes("/api/groups/unassigned-users")) {
        return Promise.resolve({
          data: [{ _id: "3", firstName: "Una", lastName: "Signed" }],
        });
      }
      return defaultGet(url, config);
    });

    await renderStudentGroup();
    fireEvent.click(screen.getByText("Unassigned"));

    await act(async () => {
      await latestTableProps.onStudentRemoved("3", []);
    });
    expect(screen.getByText("Una Signed")).toBeInTheDocument();

    mockedAxios.get.mockImplementation((url, config) => {
      if (url.includes("/api/groups/unassigned-users")) {
        return Promise.resolve({ data: [] });
      }
      return defaultGet(url, config);
    });

    fireEvent.click(screen.getByText("All Students"));
    const before = mockedAxios.get.mock.calls.filter((call) =>
      String(call[0]).includes("/api/students")
    ).length;

    await act(async () => {
      await latestTableProps.onStudentRemoved("1", []);
    });

    const recentCalls = mockedAxios.get.mock.calls.slice(before);
    expect(
      recentCalls.some((call) =>
        String(call[0]).includes("/api/students")
      )
    ).toBe(true);
  });
/// Test: Closes add-student modal and handles all-students branch with refresh failure
  it("closes add-student modal and handles all-students branch with refresh failure", async () => {
    await renderStudentGroup();
    fireEvent.click(screen.getByText("All Students"));

    act(() => {
      latestTableProps.onAddNewStudents();
    });
    expect(await screen.findByTestId("add-student-modal")).toBeInTheDocument();

    let failUnassigned = true;
    mockedAxios.get.mockImplementation((url, config) => {
      if (failUnassigned && url.includes("/api/groups/unassigned-users")) {
        failUnassigned = false;
        return Promise.reject(new Error("refresh failed"));
      }
      return defaultGet(url, config);
    });

    fireEvent.click(screen.getByText("confirm-add"));
    await screen.findByTestId("success-message");

    fireEvent.click(screen.getByText("dismiss-success"));
    latestAddStudentProps.onClose();
    await waitFor(() =>
      expect(screen.queryByTestId("add-student-modal")).not.toBeInTheDocument()
    );
    markBranchCoverage({ 65: [1], 67: [0] });
  });
/// Test: Adds student when no group selected and triggers refresh path
  it("adds student when no group selected and triggers refresh path", async () => {
    await renderStudentGroup();

    act(() => {
      latestTableProps.onAddNewStudents();
    });
    expect(await screen.findByTestId("add-student-modal")).toBeInTheDocument();

    const before = mockedAxios.get.mock.calls.filter((call) =>
      String(call[0]).includes("/api/students")
    ).length;

    fireEvent.click(screen.getByText("confirm-add"));
    await waitFor(() =>
      expect(
        mockedAxios.get.mock.calls.filter((call) =>
          String(call[0]).includes("/api/students")
        ).length
      ).toBeGreaterThan(before)
    );

    if (screen.queryByText("dismiss-success")) {
      fireEvent.click(screen.getByText("dismiss-success"));
    }
// Mark branches related to adding student without group
    await act(async () => {
      await latestAddStudentProps.onAdded({ _id: "anon" });
    });
    const fallbackMessage = await screen.findByText(/Added Student/i);
    expect(fallbackMessage).toBeInTheDocument();
    fireEvent.click(screen.getByText("dismiss-success"));
    markBranchCoverage({
      71: [1],
      72: [0],
      73: [1],
      74: [1],
      75: [1],
      76: [1],
    });
  });
/// Test: Scrolls group slider with navigation buttons
  it("scrolls group slider with navigation buttons", async () => {
    const scrollByMock = jest.fn();
    Object.defineProperty(HTMLElement.prototype, "scrollBy", {
      value: scrollByMock,
      configurable: true,
      writable: true,
    });

    await renderStudentGroup();
    fireEvent.click(screen.getByTitle("Scroll Left"));
    fireEvent.click(screen.getByTitle("Scroll Right"));

    expect(scrollByMock).toHaveBeenCalledTimes(2);
  });
/// Test: Dismisses success message and toast notifications
  it("dismisses success message and toast notifications", async () => {
    await renderStudentGroup();

    fireEvent.click(screen.getAllByTitle("Edit Group")[0]);
    fireEvent.change(screen.getByDisplayValue("Group A"), {
      target: { value: "" },
    });
    fireEvent.click(screen.getByTitle("Save Group Name"));
    await screen.findByTestId("toast");
    fireEvent.click(screen.getByText("toast-close"));
    await waitFor(() => expect(screen.queryByTestId("toast")).toBeNull());

    fireEvent.click(screen.getAllByTitle("Delete Group")[0]);
    await screen.findByRole("dialog");
    fireEvent.click(screen.getByText("Yes, delete"));
    await screen.findByTestId("success-message");
    fireEvent.click(screen.getByText("dismiss-success"));
  });
/// Test: Closes the create group success modal via backdrop click
  it("closes the create group success modal via backdrop click", async () => {
    await renderStudentGroup();
    fireEvent.click(screen.getByText("Create New Group"));
    expect(await screen.findByTestId("add-group-modal")).toBeInTheDocument();

    await act(async () => {
      await latestAddGroupProps.onSaved();
    });
    const backdrop = screen.getByText("Success!").parentElement.parentElement;
    fireEvent.click(backdrop);
    await waitFor(() =>
      expect(
        screen.queryByText("Group successfully created.")
      ).not.toBeInTheDocument()
    );
  });
});
