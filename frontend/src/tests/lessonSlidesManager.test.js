/**
 * @file lessonSlidesManager.test.js
 */

import React from "react";
import {
  render,
  screen,
  fireEvent,
  within,
  cleanup,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";

/* ---------- Silence only benign console noise (keep real failures visible) ---------- */
const __origConsoleError = console.error;
beforeEach(() => {
  jest.spyOn(console, "error").mockImplementation((...args) => {
    const first = args[0];
    const msg = first && (first.message || String(first));
    if (
      /not wrapped in act|ReactDOMTestUtils\.act|Warning:.*(update|layout|act)/i.test(
        msg
      )
    ) {
      return;
    }
    __origConsoleError(...args);
  });
});
afterEach(() => {
  cleanup();
  jest.restoreAllMocks();
});

/* ---------- Polyfill DOM point APIs (jsdom lacks these) ---------- */
const __origElementsFromPoint = document.elementsFromPoint;
const __origElementFromPoint = document.elementFromPoint;
beforeAll(() => {
  if (typeof document.elementsFromPoint !== "function") {
    document.elementsFromPoint = () => [];
  }
  if (typeof document.elementFromPoint !== "function") {
    document.elementFromPoint = () => null;
  }
});
afterAll(() => {
  document.elementsFromPoint = __origElementsFromPoint;
  document.elementFromPoint = __origElementFromPoint;
});

/* ---------- Lazy import with env so API_BASE is picked up at module import ---------- */
let LessonSlidesManager;
const load = () => {
  if (!LessonSlidesManager) {
    process.env.REACT_APP_API_BASE = "http://api.test";
    // eslint-disable-next-line global-require
    LessonSlidesManager = require("../components/lessonSlidesManager").default;
  }
  return LessonSlidesManager;
};

/* --------------------------------- Helpers --------------------------------- */

const DataTransferStub = () => {
  const store = {};
  return {
    setData: (t, v) => {
      store[t] = String(v);
    },
    getData: (t) => store[t] || "",
    dropEffect: "move",
    effectAllowed: "move",
  };
};

const mkSlides = () => [
  { id: 101, title: "A", visible: true, _rev: 5, objectKey: "obj/one.png" },
  { id: 202, title: "B", visible: false, etag: "etag-2" }, // no objectKey → lesson path
];

const mount = (props = {}) => {
  const Comp = load();
  const defaults = {
    kind: "pptx",
    slides: mkSlides(),
    lessonId: "L-123",
    onTitleChange: jest.fn(),
    onVisibilityChange: jest.fn(),
    onDelete: jest.fn(),
    onReorder: jest.fn(),
    conversionStatus: { state: "processing", progress: null, message: "" },
    onRetryConversionCheck: jest.fn(),
  };
  const utils = render(<Comp {...defaults} {...props} />);
  return { ...defaults, ...props, ...utils };
};

const getList = () => document.querySelector(".lsm-list");
const getRows = () => Array.from(document.querySelectorAll(".lsm-row"));
const getDragHandle = (row) =>
  within(row).getByRole("button", { name: /reorder slide/i });
const getDeleteBtn = (row, idx) =>
  within(row).getByRole("button", {
    name: new RegExp(`Delete Page ${idx + 1}`, "i"),
  });

/* --------------------------------- Tests --------------------------------- */

test("returns null for non-slide kind (e.g., mp4)", () => {
  const Comp = load();
  const { container } = render(<Comp kind="mp4" slides={[]} />);
  expect(container.firstChild).toBeNull();
});

test("progress panel: queued + determinate progress + retry calls handler", async () => {
  const onRetry = jest.fn();
  mount({
    slides: [],
    kind: "pptx",
    conversionStatus: { state: "queued", progress: 50, message: "" },
    onRetryConversionCheck: onRetry,
  });

  expect(screen.getByText(/Converting slides…/i)).toBeInTheDocument();
  const progress = screen.getByLabelText(/Conversion progress/i);
  const bar = progress.querySelector(".lsm-progress-bar");
  expect(bar.style.width).toBe("50%");

  await userEvent.click(screen.getByRole("button", { name: /Retry now/i }));
  expect(onRetry).toHaveBeenCalledTimes(1);
});

test("progress panel: error state uses custom message", () => {
  mount({
    slides: [],
    kind: "ppt",
    conversionStatus: { state: "error", progress: null, message: "Custom err" },
  });
  expect(screen.getByText(/Conversion failed/i)).toBeInTheDocument();
  expect(screen.getByText(/Custom err/i)).toBeInTheDocument();
});

test("renders rows with correct preview URLs (objectKey vs lesson/idx) and hidden mask", () => {
  mount();

  const rows = getRows();
  expect(rows).toHaveLength(2);

  const img0 = rows[0].querySelector("img.lsm-img");
  expect(img0).toBeTruthy();
  expect(img0.src).toMatch(
    /^http:\/\/api\.test\/api\/media\/object\/obj%2Fone\.png\/stream\?b=5(&|$)/
  );

  const img1 = rows[1].querySelector("img.lsm-img");
  expect(img1.src).toMatch(
    /^http:\/\/api\.test\/api\/media\/lesson\/L-123\/slide\/1\?b=etag-2/
  );

  expect(rows[1].className).toMatch(/is-hidden/);
  expect(within(rows[1]).getByText(/Hidden/i)).toBeInTheDocument();
});

test("title change and visibility toggle invoke callbacks with rowId", async () => {
  const { onTitleChange, onVisibilityChange } = mount();

  const rows = getRows();
  const titleInput = within(rows[0]).getByPlaceholderText(/Page 1 title/i);

  fireEvent.change(titleInput, { target: { value: "New Title" } });
  expect(onTitleChange).toHaveBeenLastCalledWith(101, "New Title");

  const vis = within(rows[1]).getByRole("checkbox", {
    name: /Show this slide/i,
  });
  expect(vis).not.toBeChecked();
  await userEvent.click(vis);
  expect(onVisibilityChange).toHaveBeenLastCalledWith(202, true);
});

test("delete button click and Delete key invoke onDelete with rowId", () => {
  const { onDelete } = mount();
  const rows = getRows();

  const del0 = getDeleteBtn(rows[0], 0);
  fireEvent.click(del0);
  expect(onDelete).toHaveBeenCalledWith(101);

  const del1 = getDeleteBtn(rows[1], 1);
  del1.focus();
  fireEvent.keyDown(del1, { key: "Delete" });
  expect(onDelete).toHaveBeenCalledWith(202);
});

test("image error shows placeholder; Retry removes error and adds &r=1 param", async () => {
  mount();

  const row = getRows()[0];
  let img = within(row).getByRole("img", { name: "A" });
  fireEvent.error(img);

  const retryBtn = await screen.findByRole("button", { name: /Retry/i });
  await userEvent.click(retryBtn);

  img = within(row).getByRole("img", { name: "A" });
  expect(img.src).toMatch(/[\?&]r=1/);
});

test("keyboard reorder on drag handle: Alt+ArrowDown / Alt+ArrowUp", () => {
  const { onReorder } = mount();
  const rows = getRows();

  const handle1 = getDragHandle(rows[1]);
  handle1.focus();

  fireEvent.keyDown(handle1, { key: "ArrowDown", altKey: true });
  expect(onReorder).toHaveBeenCalledWith(1, 1);

  fireEvent.keyDown(handle1, { key: "ArrowUp", altKey: true });
  expect(onReorder).toHaveBeenCalledWith(1, 0);
});

test("compact reorder buttons + move-to select", async () => {
  const { onReorder } = mount();
  const rows = getRows();

  const up0 = within(rows[0]).getByTitle(/Move up/i);
  const down0 = within(rows[0]).getByTitle(/Move down/i);
  expect(up0).toBeDisabled();
  expect(down0).toBeEnabled();
  await userEvent.click(down0);
  expect(onReorder).toHaveBeenCalledWith(0, 1);

  const sel1 = within(rows[1]).getByLabelText(/Move to position/i);
  await userEvent.selectOptions(sel1, "0"); // valid moveTo path
  expect(onReorder).toHaveBeenCalledWith(1, 0);
});

test("DnD reorder via container-level handlers (elementsFromPoint + drop)", () => {
  const { onReorder } = mount();
  const list = getList();
  const rows = getRows();
  const fromRow = rows[0];
  const toRow = rows[1];

  const origEfp = document.elementsFromPoint;
  document.elementsFromPoint = () => [toRow];

  const dt = DataTransferStub();

  const handle = getDragHandle(fromRow);
  fireEvent.dragStart(handle, { dataTransfer: dt });
  expect(fromRow.className).toMatch(/dragging/);

  fireEvent.dragOver(list, { dataTransfer: dt, clientX: 5, clientY: 5 });

  fireEvent.drop(list, { dataTransfer: dt, clientX: 5, clientY: 5 });
  expect(onReorder).toHaveBeenCalledWith(0, 1);

  fireEvent.dragEnd(handle, { dataTransfer: dt });
  expect(fromRow.className).not.toMatch(/dragging/);

  document.elementsFromPoint = origEfp;
});

test("container DnD also works using dataTransfer payload (no prior dragStart)", () => {
  const { onReorder } = mount();
  const list = getList();
  const rows = getRows();
  const toRow = rows[0];

  const origEfp = document.elementsFromPoint;
  document.elementsFromPoint = () => [toRow];

  const dt = DataTransferStub();
  dt.setData("application/x-lsm-index", "1");

  fireEvent.dragOver(list, { dataTransfer: dt, clientX: 0, clientY: 0 });
  fireEvent.drop(list, { dataTransfer: dt, clientX: 0, clientY: 0 });

  expect(onReorder).toHaveBeenCalledWith(1, 0);

  document.elementsFromPoint = origEfp;
});

/* ----------------------- Extra coverage add-ons ----------------------- */

test("progress panel: processing with indeterminate progress shows spinner", () => {
  mount({
    slides: [],
    kind: "pptx",
    conversionStatus: { state: "processing", progress: null, message: "" },
  });
  expect(screen.getByLabelText(/Conversion in progress/i)).toBeInTheDocument();
});

test("progress panel: clicking Retry is safe when no handler provided", async () => {
  mount({
    slides: [],
    kind: "ppt",
    conversionStatus: { state: "error", progress: null, message: "" },
  });
  const btn = screen.getByRole("button", { name: /Retry now/i });
  await userEvent.click(btn);
  expect(screen.getByText(/Conversion failed/i)).toBeInTheDocument();
});

test("list drop: ignores when no drag origin and no payload present", () => {
  const { onReorder } = mount();
  const list = getList();

  const origEfp = document.elementsFromPoint;
  document.elementsFromPoint = () => [];
  const dt = new (function DT() {
    this.store = {};
    this.setData = (t, v) => {
      this.store[t] = String(v);
    };
    this.getData = (t) => this.store[t] || "";
  })();

  fireEvent.drop(list, { dataTransfer: dt, clientX: 5, clientY: 5 });
  expect(onReorder).not.toHaveBeenCalled();

  document.elementsFromPoint = origEfp;
});

test("list drop: snaps to last slide when nothing is under the cursor", () => {
  const { onReorder } = mount();
  const list = getList();
  const rows = getRows();
  const fromRow = rows[0];

  const origEfp = document.elementsFromPoint;
  document.elementsFromPoint = () => []; // forces fallback → last index

  const dt = DataTransferStub();
  const handle = getDragHandle(fromRow);

  fireEvent.dragStart(handle, { dataTransfer: dt });
  fireEvent.drop(list, { dataTransfer: dt, clientX: 0, clientY: 0 });

  expect(onReorder).toHaveBeenCalledWith(0, 1);

  fireEvent.dragEnd(handle, { dataTransfer: dt });
  document.elementsFromPoint = origEfp;
});

test("drag handle sets payload for multiple MIME types", () => {
  const Comp = load();
  const onReorder = jest.fn();
  render(<Comp kind="pptx" slides={mkSlides()} onReorder={onReorder} />);

  const handle0 = getDragHandle(getRows()[0]);

  const dt = new (function DT() {
    this.store = {};
    this.setData = (t, v) => {
      this.store[t] = String(v);
    };
    this.getData = (t) => this.store[t] || "";
    this.dropEffect = "";
    this.effectAllowed = "";
  })();

  fireEvent.dragStart(handle0, { dataTransfer: dt });

  expect(dt.getData("application/x-lsm-index")).toBe("0");
  expect(dt.getData("text/plain")).toBe("0");
  expect(dt.getData("text")).toBe("0");
  expect(dt.effectAllowed).toBe("move");
});

test("keyboard reorder: Alt+ArrowUp on first row still calls onReorder(0,0)", () => {
  const { onReorder } = mount();
  const rows = getRows();
  const handle0 = getDragHandle(rows[0]);
  handle0.focus();
  fireEvent.keyDown(handle0, { key: "ArrowUp", altKey: true });
  expect(onReorder).toHaveBeenCalledWith(0, 0);
});

test("move-to select: selecting same index is a no-op", async () => {
  const { onReorder } = mount();
  const rows = getRows();
  const sel0 = within(rows[0]).getByLabelText(/Move to position/i);

  const callsBefore = onReorder.mock.calls.length;
  await userEvent.selectOptions(sel0, "0");
  expect(onReorder.mock.calls.length).toBe(callsBefore);
});

test("Backspace key on delete button also triggers onDelete", () => {
  const { onDelete } = mount();
  const rows = getRows();
  const del0 = getDeleteBtn(rows[0], 0);
  del0.focus();
  fireEvent.keyDown(del0, { key: "Backspace" });
  expect(onDelete).toHaveBeenCalledWith(101);
});

test("last row 'Move down' is disabled", () => {
  mount();
  const rows = getRows();
  const down1 = within(rows[1]).getByTitle(/Move down/i);
  expect(down1).toBeDisabled();
});

test("image alt falls back to 'Slide N' when title is empty", () => {
  mount({
    slides: [{ id: 1, title: "", visible: true, objectKey: "obj/with.png" }],
  });
  const img = screen.getByRole("img", { name: /Slide 1/i });
  expect(img).toBeInTheDocument();
});

test("placeholder is shown with no preview URL (no objectKey + no lessonId) and no Retry button", () => {
  mount({
    lessonId: undefined,
    slides: [{ id: 1, title: "X", visible: true }],
  });

  const wrap = document.querySelector(".lsm-placeholder");
  expect(wrap).toBeTruthy();
  expect(within(wrap).getByText(/^Page 1$/i)).toBeInTheDocument();
  expect(
    screen.queryByRole("button", { name: /Retry/i })
  ).not.toBeInTheDocument();
});

test("bust cache uses updatedAt when _rev/etag are absent", () => {
  mount({
    lessonId: "L-777",
    slides: [{ id: 9, title: "T", visible: true, updatedAt: 12345 }],
  });
  const img = document.querySelector("img.lsm-img");
  expect(img.src).toMatch(/\/lesson\/L-777\/slide\/0\?b=12345/);
});

test("container DnD works with text/plain payload fallback", () => {
  const { onReorder } = mount();
  const list = getList();
  const rows = getRows();
  const toRow = rows[0];

  const origEfp = document.elementsFromPoint;
  document.elementsFromPoint = () => [toRow];

  const dt = DataTransferStub();
  dt.setData("text/plain", "1");

  fireEvent.dragOver(list, { dataTransfer: dt, clientX: 0, clientY: 0 });
  fireEvent.drop(list, { dataTransfer: dt, clientX: 0, clientY: 0 });

  expect(onReorder).toHaveBeenCalledWith(1, 0);

  document.elementsFromPoint = origEfp;
});

/* ---- Progress surface: assert stopPropagation & preventDefault (covers 186–189) ---- */
test("progress panel calls stopPropagation on both panel and surface; drag/drop prevent default", () => {
  const { container } = mount({
    slides: [],
    kind: "pptx",
    conversionStatus: { state: "queued", progress: null, message: "" },
  });

  const panel = container.querySelector(".lsm-empty-panel");
  const surface = container.querySelector(".lsm-progress-surface");
  expect(panel).toBeTruthy();
  expect(surface).toBeTruthy();

  const stopSpy = jest.spyOn(Event.prototype, "stopPropagation");

  fireEvent.click(panel);
  fireEvent.mouseDown(panel);

  fireEvent.click(surface);
  fireEvent.mouseDown(surface);

  const dgo = new Event("dragover", { bubbles: true, cancelable: true });
  const drp = new Event("drop", { bubbles: true, cancelable: true });
  surface.dispatchEvent(dgo);
  surface.dispatchEvent(drp);
  expect(dgo.defaultPrevented).toBe(true);
  expect(drp.defaultPrevented).toBe(true);

  expect(stopSpy).toHaveBeenCalled();
  stopSpy.mockRestore();
});

/* ---- Extra: list dragover with no slides prevents default and resolves index safely ---- */
test("list dragover with no slides prevents default (safe index=0 path)", () => {
  mount({
    slides: [],
    kind: "pptx",
    conversionStatus: { state: "queued", progress: null, message: "" },
  });
  const list = getList();
  const ev = new Event("dragover", { bubbles: true, cancelable: true });
  const ok = list.dispatchEvent(ev);
  expect(ok).toBe(false);
  expect(ev.defaultPrevented).toBe(true);
});

/* ---- IMG drag guard ---- */
test("dragging the IMG does not start a row drag (no 'dragging' class)", () => {
  mount();
  const row = getRows()[0];
  const img = within(row).getByRole("img", { name: "A" });

  const ev = new Event("dragstart", { bubbles: true, cancelable: true });
  const ok = img.dispatchEvent(ev);
  expect(ok).toBe(false);
  expect(ev.defaultPrevented).toBe(true);
  expect(row.className).not.toMatch(/dragging/);
});
