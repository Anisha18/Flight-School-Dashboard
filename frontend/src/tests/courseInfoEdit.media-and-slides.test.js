/**
 * courseInfoEdit.modules-lessons-and-save.test.js
 * Focus: modules/lessons (edits, drafts, deletes) + save orchestration.
 */

import React from "react";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import axios from "axios";

// ---------------------- Inline setup ----------------------
const realConsoleError = console.error;
const realConsoleWarn = console.warn;

beforeAll(() => {
  jest.spyOn(console, "error").mockImplementation((...args) => {
    const m = String(args[0] ?? "");
    if (
      /not wrapped in act|act\(|Warning/i.test(m) ||
      /^Save failed:/i.test(m) ||
      /^Error fetching course:/i.test(m) ||
      /^Error fetching groups:/i.test(m)
    )
      return;
    realConsoleError(...args);
  });
  jest.spyOn(console, "warn").mockImplementation((...args) => {
    const m = String(args[0] ?? "");
    if (/React does not recognize/i.test(m)) return;
    realConsoleWarn(...args);
  });

  global.URL.createObjectURL = jest.fn(() => "blob://local-preview");
  global.URL.revokeObjectURL = jest.fn();
  global.fetch = jest.fn().mockResolvedValue({
    ok: true,
    json: async () => ({
      file: {
        _id: "fake-file-id",
        fileName: "new.pdf",
        fileUrl: "/media/new.pdf",
        mime: "application/pdf",
        size: 3,
        title: "new.pdf",
      },
    }),
  });
});

afterAll(() => {
  console.error.mockRestore();
  console.warn.mockRestore();
});

// --------------------------------- Mocks ---------------------------------
jest.mock("axios");
const mockNavigate = jest.fn();
let mockSearchParams = new URLSearchParams("?id=course123");
jest.mock("react-router-dom", () => ({
  useNavigate: () => mockNavigate,
  useSearchParams: () => [mockSearchParams],
}));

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
jest.mock("../components/addModule", () => {
  return function AddModule({ visible, onClose, onAddDraft }) {
    if (!visible) return null;
    return (
      <div data-testid="add-module-modal">
        <button onClick={onClose}>Close</button>
        <button
          onClick={() =>
            onAddDraft({ title: "New Module", lessonTitle: "New Lesson" })
          }
        >
          Add Draft Module
        </button>
      </div>
    );
  };
});
jest.mock("../components/addLesson", () => {
  return function AddLesson({ visible, onClose, onAddDraft }) {
    if (!visible) return null;
    return (
      <div data-testid="add-lesson-modal">
        <button onClick={onClose}>Close</button>
        <button onClick={() => onAddDraft({ title: "New Lesson" })}>
          Add Draft Lesson
        </button>
      </div>
    );
  };
});
/**
 * ULINT mock: expose a button to simulate adding text content so
 * the lesson becomes dirty and Save enables.
 */
jest.mock("../components/uploadLessonInText", () => {
  const React = require("react");
  return function UploadLessonInText({
    savedItems = [],
    onAddContext,
    onTextChange,
    onTextSave,
  }) {
    return (
      <div data-testid="ulint">
        <div data-testid="saved-count">{savedItems.length}</div>
        <button
          onClick={() => {
            onAddContext?.();
            onTextChange?.("hello");
            onTextSave?.();
          }}
        >
          Add Dummy Text
        </button>
      </div>
    );
  };
});
jest.mock("../components/uploadFileModal.js", () => {
  return function UploadFileModal() {
    return null;
  };
});

/**
 * Slides manager mock: simple controls to edit the first slide's title/visibility.
 * Keeping at top so Jest hoists it before importing the SUT.
 */
jest.mock("../components/lessonSlidesManager", () => {
  const React = require("react");
  return function SlidesMgr({ slides, onTitleChange, onVisibilityChange }) {
    return (
      <div data-testid="slides-mgr">
        <button onClick={() => onTitleChange(slides[0].id, "Renamed Slide")}>
          Rename First Slide
        </button>
        <button onClick={() => onVisibilityChange(slides[0].id, false)}>
          Hide First Slide
        </button>
      </div>
    );
  };
});

// --------------------------------- SUT -----------------------------------
import CourseInfoEdit from "../components/CourseInfoEdit";

// --------------------------------- Helpers --------------------------------
const API_BASE = "http://localhost:3001";
const PERSIST_LESSON_ID = "507f191e810c19729de860ea"; // 24-char hex

function renderCourse({
  courseData = {
    _id: "course123",
    title: "Test Course",
    accessGroups: [{ _id: "g1", name: "Alpha Group" }],
    modules: [
      {
        _id: "m1",
        title: "Test Module",
        lessons: [
          { _id: PERSIST_LESSON_ID, title: "First Lesson", isDraft: false },
        ],
      },
    ],
  },
  groupList = [
    { _id: "g1", name: "Alpha Group" },
    { _id: "g2", name: "Beta Group" },
  ],
} = {}) {
  process.env.REACT_APP_API_BASE = API_BASE;

  axios.get.mockImplementation((url) => {
    if (url.includes("/api/course/"))
      return Promise.resolve({ data: courseData });
    if (url.endsWith("/api/groups"))
      return Promise.resolve({ data: groupList });
    return Promise.resolve({ data: {} });
  });
  axios.put = jest.fn().mockResolvedValue({ data: { success: true } });
  axios.post = jest.fn().mockResolvedValue({ data: { success: true } });
  axios.delete = jest.fn().mockResolvedValue({ data: { success: true } });

  return render(<CourseInfoEdit />);
}

beforeEach(() => {
  jest.clearAllMocks();
  mockNavigate.mockReset();
  mockSearchParams = new URLSearchParams("?id=course123");
});

// --------------------------------- Tests ----------------------------------

test("open module detail view", async () => {
  renderCourse();
  await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(2));

  const mod = await screen.findByText("Test Module");
  await userEvent.click(mod);

  expect(screen.getByText("Lessons")).toBeInTheDocument();
  expect(screen.getByText("First Lesson")).toBeInTheDocument();
});

test("add draft module and draft lesson; save posts module & lesson", async () => {
  renderCourse();
  await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(2));

  await userEvent.click(await screen.findByText("Add Module"));
  await userEvent.click(screen.getByText("Add Draft Module"));
  expect(
    await screen.findByText("Module added (draft)")
  ).toBeInTheDocument();
  expect(await screen.findByText("New Module")).toBeInTheDocument();

  // open it and add draft lesson
  await userEvent.click(screen.getByText("New Module"));
  await userEvent.click(screen.getByText("Add New Lesson"));
  await userEvent.click(screen.getByText("Add Draft Lesson"));
  expect(
    await screen.findByText("Lesson added (draft)")
  ).toBeInTheDocument();

  // there can be 2 "New Lesson" rows (seeded by modal + manually added)
  const newLessons = await screen.findAllByText("New Lesson", {
    selector: "h3.lesson-title-cie",
  });
  expect(newLessons.length).toBeGreaterThanOrEqual(1);

  // After Save, the component refetches to discover created ids.
  // Provide two "latest" snapshots: after module create (no lessons),
  // then after lesson create (module contains lesson).
  axios.get
    .mockImplementationOnce(() =>
      Promise.resolve({
        data: {
          _id: "course123",
          title: "Test Course",
          accessGroups: [{ _id: "g1", name: "Alpha Group" }],
          modules: [
            {
              _id: "m1",
              title: "Test Module",
              lessons: [
                {
                  _id: PERSIST_LESSON_ID,
                  title: "First Lesson",
                  isDraft: false,
                },
              ],
            },
            { _id: "mNEW", title: "New Module", lessons: [] },
          ],
        },
      })
    )
    .mockImplementationOnce(() =>
      Promise.resolve({
        data: {
          _id: "course123",
          title: "Test Course",
          accessGroups: [{ _id: "g1", name: "Alpha Group" }],
          modules: [
            {
              _id: "m1",
              title: "Test Module",
              lessons: [
                {
                  _id: PERSIST_LESSON_ID,
                  title: "First Lesson",
                  isDraft: false,
                },
              ],
            },
            {
              _id: "mNEW",
              title: "New Module",
              lessons: [
                {
                  _id: "507f191e810c19729de860eb",
                  title: "New Lesson",
                  isDraft: false,
                },
              ],
            },
          ],
        },
      })
    );

  const save = screen.getByText("Save Course");
  await waitFor(() => expect(save).toBeEnabled());
  await userEvent.click(save);

  // course PUT happens
  await waitFor(() => {
    expect(axios.put).toHaveBeenCalledWith(
      `${API_BASE}/api/course/course123`,
      expect.objectContaining({ title: "Test Course", accessGroups: ["g1"] })
    );
  });

  // module POST happens (created)
  expect(
    axios.post.mock.calls.some(
      ([u]) => u === `${API_BASE}/api/course/course123/modules`
    )
  ).toBe(true);

  // lesson POST happens under /modules/:id/lessons
  expect(
    axios.post.mock.calls.some(([u]) =>
      /\/api\/course\/modules\/.+\/lessons$/.test(u)
    )
  ).toBe(true);
});

test("delete persisted module queues delete and calls DELETE on save", async () => {
  renderCourse();
  await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(2));

  await userEvent.click(await screen.findByText("Test Module"));
  await userEvent.click(screen.getByText("Delete Module"));

  expect(
    screen.getByText("Confirm Module Deletion?")
  ).toBeInTheDocument();
  await userEvent.click(screen.getByText("Delete"));

  // back to list
  expect(screen.getByText("Add Module")).toBeInTheDocument();

  const save = screen.getByText("Save Course");
  await waitFor(() => expect(save).toBeEnabled());
  await userEvent.click(save);

  await waitFor(() => {
    expect(axios.delete).toHaveBeenCalledWith(
      `${API_BASE}/api/course/modules/m1`
    );
  });
});

test("delete a draft module does not call DELETE; save disabled", async () => {
  renderCourse();
  await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(2));

  // add draft
  await userEvent.click(await screen.findByText("Add Module"));
  await userEvent.click(screen.getByText("Add Draft Module"));
  await screen.findByText("New Module");

  // delete it
  await userEvent.click(screen.getByText("New Module"));
  await userEvent.click(screen.getByText("Delete Module"));
  await userEvent.click(screen.getByText("Delete"));

  const save = screen.getByText("Save Course");
  expect(save).toBeDisabled();
  expect(
    axios.delete.mock.calls.some(([u]) =>
      /\/api\/course\/modules\//.test(u)
    )
  ).toBe(false);
});

test("inline module rename (commit & cancel); duplicate module name shows error", async () => {
  const courseData = {
    _id: "course123",
    title: "Test Course",
    accessGroups: [{ _id: "g1", name: "Alpha Group" }],
    modules: [
      { _id: "m1", title: "Alpha", lessons: [] },
      { _id: "m2", title: "Beta", lessons: [] },
    ],
  };
  renderCourse({ courseData });
  await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(2));

  // edit Beta → rename to BetaPrime
  const betaItem = screen.getByText("Beta").closest(".module-item-cie");
  await userEvent.click(
    within(betaItem).getByRole("button", { name: "edit" })
  );
  const editable = within(betaItem)
    .getAllByDisplayValue("Beta")
    .find((i) => !i.readOnly);
  await userEvent.clear(editable);
  await userEvent.type(editable, "BetaPrime");
  await userEvent.keyboard("{Enter}");
  expect(screen.getByText("BetaPrime")).toBeInTheDocument();

  // now try to rename Alpha -> BetaPrime (conflict)
  const alphaItem = screen.getByText("Alpha").closest(".module-item-cie");
  await userEvent.click(
    within(alphaItem).getByRole("button", { name: "edit" })
  );
  const alphaInput = within(alphaItem)
    .getAllByDisplayValue("Alpha")
    .find((i) => !i.readOnly);
  await userEvent.clear(alphaInput);
  await userEvent.type(alphaInput, "BetaPrime");
  await userEvent.keyboard("{Enter}");
  expect(
    await screen.findByText(/already exists in this course/i)
  ).toBeInTheDocument();
  expect(screen.getByText("Alpha")).toBeInTheDocument(); // reverted
});

test("inline lesson rename (commit/cancel) and duplicate title error in selected module", async () => {
  const courseData = {
    _id: "course123",
    title: "Test Course",
    accessGroups: [{ _id: "g1", name: "Alpha Group" }],
    modules: [
      {
        _id: "m1",
        title: "Mod",
        lessons: [
          { _id: PERSIST_LESSON_ID, title: "L1", isDraft: false },
          { _id: "507f191e810c19729de860eb", title: "L2", isDraft: false },
        ],
      },
    ],
  };
  renderCourse({ courseData });
  await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(2));

  await userEvent.click(await screen.findByText("Mod"));

  // edit L2 → L2Prime
  const lessonRow = screen.getByText("L2").closest(".lesson-item-cie");
  await userEvent.click(
    within(lessonRow).getByRole("button", { name: "edit" })
  );
  const input = within(lessonRow).getByDisplayValue("L2");
  await userEvent.clear(input);
  await userEvent.type(input, "L2Prime");
  await userEvent.keyboard("{Enter}");
  expect(screen.getByText("L2Prime")).toBeInTheDocument();

  // duplicate to L1
  const row2 = screen.getByText("L2Prime").closest(".lesson-item-cie");
  await userEvent.click(
    within(row2).getByRole("button", { name: "edit" })
  );
  const input2 = within(row2).getByDisplayValue("L2Prime");
  await userEvent.clear(input2);
  await userEvent.type(input2, "L1");
  await userEvent.keyboard("{Enter}");
  expect(
    await screen.findByText(/already exists in this module/i)
  ).toBeInTheDocument();
  expect(screen.getByText("L2Prime")).toBeInTheDocument(); // reverted
});

test("save: inline edits for persisted items call module/lesson PUT; button disables after save", async () => {
  renderCourse();
  await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(2));

  // open module to edit lesson
  await userEvent.click(await screen.findByText("Test Module"));

  // edit lesson title
  const row = screen
    .getByText("First Lesson")
    .closest(".lesson-item-cie");
  await userEvent.click(within(row).getByRole("button", { name: "edit" }));
  const input = within(row).getByDisplayValue("First Lesson");
  await userEvent.clear(input);
  await userEvent.type(input, "First Lesson Renamed");
  await userEvent.keyboard("{Enter}");

  // go back to module list to edit module title inline
  await userEvent.click(screen.getByText("Cancel"));
  const moduleItem = screen
    .getByText("Test Module")
    .closest(".module-item-cie");
  await userEvent.click(
    within(moduleItem).getByRole("button", { name: "edit" })
  );
  const minput = within(moduleItem)
    .getAllByDisplayValue("Test Module")
    .find((i) => !i.readOnly);
  await userEvent.clear(minput);
  await userEvent.type(minput, "Module Renamed");
  await userEvent.keyboard("{Enter}");

  // Save
  const save = screen.getByText("Save Course");
  await waitFor(() => expect(save).toBeEnabled());
  await userEvent.click(save);

  await waitFor(() => {
    expect(
      axios.put.mock.calls.some(
        ([u]) => u === `${API_BASE}/api/course/module/m1`
      )
    ).toBe(true);
    expect(
      axios.put.mock.calls.some(
        ([u]) => u === `${API_BASE}/api/course/lessons/${PERSIST_LESSON_ID}`
      )
    ).toBe(true);
  });

  await waitFor(() => expect(screen.getByText("Save Course")).toBeDisabled());
});

test("unsupported media type renders fallback message", async () => {
  const courseData = {
    _id: "course123",
    title: "Test Course",
    accessGroups: [{ _id: "g1", name: "Alpha Group" }],
    modules: [
      {
        _id: "m1",
        title: "Mod",
        lessons: [
          {
            _id: "507f191e810c19729de860ef",
            title: "Weird",
            isDraft: false,
            media: { kind: "zip", objectKey: "weirdkey", mime: "application/zip" },
          },
        ],
      },
    ],
  };

  renderCourse({ courseData });
  await userEvent.click(await screen.findByText("Mod"));
  await userEvent.click(screen.getByText("Weird"));

  expect(
    screen.getByText(/Unsupported media type/i)
  ).toBeInTheDocument();
});

test("ppt slides: editing title/visibility updates payload on Save", async () => {
  const LESSON_ID = "507f191e810c19729de86111";
  const courseData = {
    _id: "course123",
    title: "Test Course",
    accessGroups: [{ _id: "g1", name: "Alpha Group" }],
    modules: [
      {
        _id: "m1",
        title: "Mod",
        lessons: [
          {
            _id: LESSON_ID,
            title: "Slides",
            isDraft: false,
            media: { kind: "ppt", objectKey: "pptkey" },
          },
        ],
      },
    ],
  };

  // Pages endpoint returns two slides with objectKeys
  axios.get.mockImplementation((url) => {
    if (url.includes(`/api/course/${courseData._id}`))
      return Promise.resolve({ data: courseData });
    if (url.endsWith("/api/groups"))
      return Promise.resolve({
        data: [{ _id: "g1", name: "Alpha Group" }],
      });
    if (url.includes(`/api/course/lessons/${LESSON_ID}/pages`)) {
      return Promise.resolve({
        data: {
          pages: [
            { index: 0, title: "S1", visible: true, objectKey: "ok1" },
            { index: 1, title: "S2", visible: true, objectKey: "ok2" },
          ],
        },
      });
    }
    return Promise.resolve({ data: {} });
  });

  axios.put = jest.fn().mockResolvedValue({ data: {} });
  axios.post = jest.fn().mockResolvedValue({ data: {} });
  axios.delete = jest.fn().mockResolvedValue({ data: {} });

  render(<CourseInfoEdit />);

  await userEvent.click(await screen.findByText("Mod"));
  await userEvent.click(screen.getByText("Slides"));

  // Wait for our mocked slides manager to render (replaces "Loading slides…")
  await screen.findByTestId("slides-mgr");

  // Use mocked slide controls
  await userEvent.click(screen.getByText("Rename First Slide"));
  await userEvent.click(screen.getByText("Hide First Slide"));

  // Save → pages payload should reflect new title/visibility
  const save = screen.getByText("Save Course");
  await waitFor(() => expect(save).toBeEnabled());
  await userEvent.click(save);

  await waitFor(() => {
    const call = axios.put.mock.calls.find(
      ([u]) => u === `${API_BASE}/api/course/lessons/${LESSON_ID}/pages`
    );
    expect(call).toBeTruthy();
    const pages = call[1].pages;
    expect(pages[0].title).toBe("Renamed Slide");
    expect(pages[0].visible).toBe(false);
  });
});
