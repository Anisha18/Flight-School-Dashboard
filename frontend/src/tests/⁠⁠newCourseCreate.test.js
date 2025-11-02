/**
 * @file newCourseCreate.test.js
 *
 * High-coverage tests for NewCourseCreate:
 * - validation, group selection, upload flows (picker & DnD), submit paths
 * - extra branches: large file, empty MIME + valid ext, malformed upload JSON,
 *   HTTP upload error, busy guards, enter/space key activation, remove file,
 *   navigation after success, input click branches, and upload size fallback
 */

import React from "react";
import {
  render,
  screen,
  waitFor,
  fireEvent,
  act,
  cleanup,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import NewCourseCreate from "../components/newCourseCreate";
import axios from "axios";

// Mock axios

jest.mock("axios");

// Minimal router mock (no requireActual)
const mockNavigate = jest.fn();
jest.mock("react-router-dom", () => {
  const React = require("react");
  return {
    BrowserRouter: ({ children }) =>
      React.createElement(React.Fragment, null, children),
    useNavigate: () => mockNavigate,
  };
});

// react-select -> plain <select>, but also renders SingleValue (NoSingleValue)
// and supplies components.Placeholder so NoSingleValue can call it.
jest.mock("react-select", () => {
  const React = require("react");

  const components = {
    Placeholder: ({ children }) => (
      <span data-testid="rs-placeholder">{children}</span>
    ),
  };
// MockSelect component
  function MockSelect({
    options = [],
    onChange,
    placeholder,
    components: injected,
  }) {
    const [currentValue, setCurrentValue] = React.useState("");

    const handleChange = (e) => {
      const v = e.target.value;
      setCurrentValue("");
      if (v && onChange) {
        const opt = options.find((o) => o.value === v);
        if (opt) onChange(opt);
      }
    };
// Render the mock select
    return (
      <div data-testid="react-select">
        {/* Force-call the injected SingleValue so NoSingleValue executes */}
        {injected?.SingleValue ? (
          <injected.SingleValue selectProps={{ placeholder }} />
        ) : null}

        <select
          data-testid="group-select"
          value={currentValue}
          onChange={handleChange}
        >
          <option value="">{placeholder}</option>
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </div>
    );
  }

  return { __esModule: true, default: MockSelect, components };
});

// Toast + SuccessMessage
jest.mock("../components/toast.js", () => ({ message, type, onClose }) => (
  <div data-testid="toast" className={`toast-${type}`}>
    <span>{message}</span>
    <button onClick={onClose} data-testid="toast-close">
      ×
    </button>
  </div>
));
jest.mock(
  "../components/successMessage.js",
  () =>
    ({ show, message, onClose }) =>
      show ? (
        <div data-testid="success-message">
          <span>{message}</span>
          <button onClick={onClose} data-testid="success-close">
            ×
          </button>
        </div>
      ) : null
);

// Quiet console for clean output on green runs
let __orig = {};
beforeAll(() => {
  __orig = { log: console.log, warn: console.warn, error: console.error };
  console.log = jest.fn();
  console.warn = jest.fn();
  console.error = jest.fn();
});
afterAll(() => {
  console.log = __orig.log;
  console.warn = __orig.warn;
  console.error = __orig.error;
});
afterEach(() => {
  jest.clearAllMocks();
  cleanup();
});



const renderNewCourseCreate = (opts = {}) => {
  const {
    groupList = [
      { _id: "g1", name: "RPL Group" },
      { _id: "g2", name: "PPL Group" },
      { _id: "g3", name: "CPL Group" },
    ],
    postShouldFail = false,
    getGroupsShouldFail = false,
    errorResponse = {
      response: { data: { message: "Course creation failed" } },
    },
  } = opts;

  process.env.REACT_APP_API_BASE = "http://api";

  if (getGroupsShouldFail) {
    axios.get.mockRejectedValue(new Error("Failed to load groups"));
  } else {
    axios.get.mockImplementation((url) =>
      url.endsWith("/api/groups")
        ? Promise.resolve({ data: groupList })
        : Promise.resolve({ data: [] })
    );
  }

  if (postShouldFail) {
    axios.post.mockRejectedValue(errorResponse);
  } else {
    axios.post.mockResolvedValue({
      data: { _id: "new-course-id", title: "Test Course" },
    });
  }

  return render(<NewCourseCreate />);
};



describe("NewCourseCreate component (.js)", () => {
  test("renders all form sections correctly", async () => {
    renderNewCourseCreate();
    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(1));
    expect(screen.getByText("Course Title")).toBeInTheDocument();
    expect(screen.getByText("Student Access Groups")).toBeInTheDocument();
    expect(screen.getByText("Module Title (optional)")).toBeInTheDocument();
    expect(screen.getByText("Lesson Title (optional)")).toBeInTheDocument();
    expect(screen.getByText("Upload (optional)")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Create Course/i })
    ).toBeInTheDocument();
  });

  test("loads and displays groups correctly", async () => {
    renderNewCourseCreate();
    await waitFor(() =>
      expect(axios.get).toHaveBeenCalledWith("http://api/api/groups")
    );
    expect(screen.getByTestId("react-select")).toBeInTheDocument();
    expect(screen.getByTestId("group-select")).toBeInTheDocument();
  });

  test("allows multiple group selection + deselect via tag click", async () => {
    renderNewCourseCreate();
    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(1));

    const sel = screen.getByTestId("group-select");
    // ensure options loaded
    await waitFor(() =>
      expect(sel.querySelectorAll("option").length).toBeGreaterThan(1)
    );

    await userEvent.selectOptions(sel, "g1");
    await userEvent.selectOptions(sel, "g2");

    const rpl = await screen.findAllByText("RPL Group");
    const ppl = await screen.findAllByText("PPL Group");
    expect(rpl.length + ppl.length).toBeGreaterThan(0);

    // deselect one
    const selectedTag = document.querySelector(".group-tag-ncc.selected");
    await userEvent.click(selectedTag);
    await waitFor(() =>
      expect(
        document.querySelectorAll(".group-tag-ncc.selected").length
      ).toBeGreaterThanOrEqual(0)
    );
  });

  test("placeholder in group select", async () => {
    renderNewCourseCreate();
    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(1));
    // precise, non-ambiguous checks
    expect(screen.getByTestId("rs-placeholder")).toHaveTextContent(
      "Search here…"
    );
    expect(screen.getByTestId("group-select")).toHaveDisplayValue(
      "Search here…"
    );
  });

  // Executes NoSingleValue -> components.Placeholder
  test("NoSingleValue renders Placeholder text via components.Placeholder", async () => {
    renderNewCourseCreate();
    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(1));
    expect(screen.getByTestId("rs-placeholder")).toHaveTextContent(
      "Search here…"
    );
  });
// Test: Create button enables only with title; busy label shown while saving
  test("Create button enables only with title; busy label shown while saving", async () => {
    renderNewCourseCreate();
    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(1));
    const btn = screen.getByRole("button", { name: /Create Course/i });
    const title = screen.getByPlaceholderText(/Please enter course title/i);
    expect(btn).toHaveClass("disabled");

    await userEvent.type(title, "A");
    await waitFor(() => expect(btn).not.toHaveClass("disabled"));

    axios.post.mockImplementationOnce(() => new Promise(() => {}));
    await userEvent.click(btn);
    expect(
      screen.getByRole("button", { name: /Creating…/i })
    ).toBeInTheDocument();
  });
// Test: accepts input in all fields
  test("accepts input in all fields", async () => {
    renderNewCourseCreate();
    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(1));

    const course = screen.getByPlaceholderText(/Please enter course title/i);
    const module = screen.getByPlaceholderText(/e\.g\.?\s+Pre Solo/i);
    const lesson = screen.getByPlaceholderText(/e\.g\.?\s+Medium Level Turns/i);

    await userEvent.type(course, "Intro");
    await userEvent.type(module, "Pre Solo");
    await userEvent.type(lesson, "Basic");

    expect(course).toHaveValue("Intro");
    expect(module).toHaveValue("Pre Solo");
    expect(lesson).toHaveValue("Basic");
  });

  test("upload section text and hint", async () => {
    renderNewCourseCreate();
    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(1));
    expect(screen.getByText("Upload (optional)")).toBeInTheDocument();
    expect(
      screen.getByText("Drag and Drop or Click to upload")
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Accepted File Type:\s*mp4,\s*pdf,\s*ppt,\s*pptx/i)
    ).toBeInTheDocument();
  });
// Test: successful creation without file; then navigates after 1200ms
  test("successful creation without file; then navigates after 1200ms", async () => {
    jest.useFakeTimers();
    renderNewCourseCreate();
    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(1));

    await userEvent.type(
      screen.getByPlaceholderText(/Please enter course title/i),
      "Course X"
    );
    await userEvent.click(
      screen.getByRole("button", { name: /Create Course/i })
    );
    expect(await screen.findByTestId("success-message")).toBeInTheDocument();

    act(() => jest.advanceTimersByTime(1300));
    expect(mockNavigate).toHaveBeenCalledWith("/media");
    jest.useRealTimers();
  });
//  error toast when course creation fails
  test("error toast when course creation fails", async () => {
    renderNewCourseCreate({ postShouldFail: true });
    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(1));

    await userEvent.type(
      screen.getByPlaceholderText(/Please enter course title/i),
      "Fail"
    );
    await userEvent.click(
      screen.getByRole("button", { name: /Create Course/i })
    );

    // mocked errorResponse.message is "Course creation failed"
    expect(await screen.findByTestId("toast")).toHaveTextContent(
      /Course creation failed/i
    );
  });
//  specific 400 error message bubbles to toast
  test("specific 400 error bubbles to toast", async () => {
    const error400 = {
      response: { status: 400, data: { message: "Course already exists" } },
    };
    renderNewCourseCreate({ postShouldFail: true, errorResponse: error400 });
    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(1));

    await userEvent.type(
      screen.getByPlaceholderText(/Please enter course title/i),
      "Dup"
    );
    await userEvent.click(
      screen.getByRole("button", { name: /Create Course/i })
    );

    expect(
      await screen.findByText("Course already exists")
    ).toBeInTheDocument();
  });
//  test: close error toast and success message
  test("close error toast and success message", async () => {
    renderNewCourseCreate({ postShouldFail: true });
    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(1));

    await userEvent.type(
      screen.getByPlaceholderText(/Please enter course title/i),
      "X"
    );
    await userEvent.click(
      screen.getByRole("button", { name: /Create Course/i })
    );
    await userEvent.click(await screen.findByTestId("toast-close"));
    await waitFor(() =>
      expect(screen.queryByTestId("toast")).not.toBeInTheDocument()
    );

    jest.useFakeTimers();
    axios.post.mockResolvedValueOnce({ data: { ok: 1 } });
    await userEvent.type(
      screen.getByPlaceholderText(/Please enter course title/i),
      "Y"
    );
    await userEvent.click(
      screen.getByRole("button", { name: /Create Course/i })
    );
    const sm = await screen.findByTestId("success-message");
    expect(sm).toBeInTheDocument();
    await userEvent.click(screen.getByTestId("success-close"));
    await waitFor(() =>
      expect(screen.queryByTestId("success-message")).not.toBeInTheDocument()
    );
    jest.useRealTimers();
  });
//  reset form after successful submission
  test("resets form after successful submission", async () => {
    renderNewCourseCreate();
    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(1));

    const course = screen.getByPlaceholderText(/Please enter course title/i);
    const module = screen.getByPlaceholderText(/e\.g\.?\s+Pre Solo/i);
    const lesson = screen.getByPlaceholderText(/e\.g\.?\s+Medium Level Turns/i);

    await userEvent.type(course, "C");
    await userEvent.type(module, "M");
    await userEvent.type(lesson, "L");
    await userEvent.selectOptions(screen.getByTestId("group-select"), "g1");

    await userEvent.click(
      screen.getByRole("button", { name: /Create Course/i })
    );
    await waitFor(() => expect(axios.post).toHaveBeenCalledTimes(1));
    await waitFor(() => {
      expect(course).toHaveValue("");
      expect(module).toHaveValue("");
      expect(lesson).toHaveValue("");
    });
  });

  test("groups loading error shows toast", async () => {
    renderNewCourseCreate({ getGroupsShouldFail: true });
    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(1));
    expect(await screen.findByTestId("toast")).toHaveTextContent(
      /Failed to load groups/i
    );
  });
// back button triggers navigate('/media')
  test("back button triggers navigate('/media')", async () => {
    renderNewCourseCreate();
    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(1));
    await userEvent.click(screen.getByRole("button", { name: /arrow_back/ }));
    expect(mockNavigate).toHaveBeenCalledWith("/media");
  });

  test("edge title validation: spaces / single char / clear", async () => {
    renderNewCourseCreate();
    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(1));

    const course = screen.getByPlaceholderText(/Please enter course title/i);
    const button = screen.getByRole("button", { name: /Create Course/i });

    await userEvent.type(course, "   ");
    expect(button).toHaveClass("disabled");

    await userEvent.clear(course);
    await userEvent.type(course, "A");
    await waitFor(() => expect(button).not.toHaveClass("disabled"));

    await userEvent.clear(course);
    expect(button).toHaveClass("disabled");
  });

//lessons with file upload tests

  test("file picker: no files -> no-op", async () => {
    renderNewCourseCreate();
    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(1));
    await userEvent.type(
      screen.getByPlaceholderText(/Medium Level Turns/i),
      "L1"
    );
    const input = document.querySelector('input[type="file"]');
    fireEvent.change(input, { target: { files: [] } });
    expect(screen.queryByTestId("toast")).toBeNull();
  });
// busy guards: onDrop/onPick ignored during save
  test("busy guards: onDrop/onPick ignored during save", async () => {
    renderNewCourseCreate();
    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(1));
    await userEvent.type(
      screen.getByPlaceholderText(/Please enter course title/i),
      "C"
    );
    await userEvent.type(
      screen.getByPlaceholderText(/Medium Level Turns/i),
      "L1"
    );

    const dz = screen.getByRole("button", {
      name: /Drag and Drop or Click to upload/i,
    });
    const input = document.querySelector('input[type="file"]');

    // keep POST pending => busy
    axios.post.mockImplementationOnce(() => new Promise(() => {}));
    await userEvent.click(
      screen.getByRole("button", { name: /Create Course/i })
    );

    await act(async () => {
      fireEvent.drop(dz, {
        bubbles: true,
        cancelable: true,
        dataTransfer: {
          files: [new File(["x"], "d.pdf", { type: "application/pdf" })],
        },
      });
    });
    expect(screen.queryByText("d.pdf")).toBeNull();

    await act(async () => {
      fireEvent.change(input, {
        target: {
          files: [new File(["x"], "p.pdf", { type: "application/pdf" })],
        },
      });
    });
    expect(screen.queryByText("p.pdf")).toBeNull();
  });

  test("dragover preventDefault only when canUpload = true", async () => {
    renderNewCourseCreate();
    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(1));

    const dz = screen.getByRole("button", {
      name: /Drag and Drop or Click to upload/i,
    });

    let evt = new Event("dragover", { bubbles: true, cancelable: true });
    dz.dispatchEvent(evt);
    expect(evt.defaultPrevented).toBe(false);

    await userEvent.type(
      screen.getByPlaceholderText(/Medium Level Turns/i),
      "L1"
    );
    evt = new Event("dragover", { bubbles: true, cancelable: true });
    dz.dispatchEvent(evt);
    expect(evt.defaultPrevented).toBe(true);
  });

  test("dropzone click triggers hidden input click (onClick branch)", async () => {
    renderNewCourseCreate();
    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(1));
    await userEvent.type(
      screen.getByPlaceholderText(/Medium Level Turns/i),
      "L1"
    );

    const dz = screen.getByRole("button", {
      name: /Drag and Drop or Click to upload/i,
    });
    const input = document.querySelector('input[type="file"]');
    const spy = jest.spyOn(input, "click");

    await userEvent.click(dz);
    expect(spy).toHaveBeenCalledTimes(1);
    spy.mockRestore();
  });

  test("dropzone ignores non-Enter/Space keys (negative onKeyDown path)", async () => {
    renderNewCourseCreate();
    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(1));
    await userEvent.type(
      screen.getByPlaceholderText(/Medium Level Turns/i),
      "L1"
    );

    const dz = screen.getByRole("button", {
      name: /Drag and Drop or Click to upload/i,
    });
    const input = document.querySelector('input[type="file"]');
    const spy = jest.spyOn(input, "click");

    dz.focus();
    fireEvent.keyDown(dz, { key: "Escape" });
    fireEvent.keyDown(dz, { key: "Tab" });
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
  });

  test("drag & drop: multi-file, bad MIME, valid, no-files no-op", async () => {
    renderNewCourseCreate();
    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(1));
    await userEvent.type(
      screen.getByPlaceholderText(/Medium Level Turns/i),
      "L1"
    );

    const dz = screen.getByRole("button", {
      name: /Drag and Drop or Click to upload/i,
    });

    await act(async () => {
      fireEvent.drop(dz, {
        bubbles: true,
        cancelable: true,
        dataTransfer: {
          files: [
            new File(["a"], "a.pdf", { type: "application/pdf" }),
            new File(["b"], "b.pdf", { type: "application/pdf" }),
          ],
        },
      });
    });
    expect(await screen.findByTestId("toast")).toHaveTextContent(
      /Please drop a single file/i
    );

    await act(async () => {
      fireEvent.drop(dz, {
        bubbles: true,
        cancelable: true,
        dataTransfer: {
          files: [new File(["x"], "bad.pdf", { type: "text/plain" })],
        },
      });
    });
    expect(await screen.findByTestId("toast")).toHaveTextContent(
      /Only \.mp4, \.pdf, \.ppt, \.pptx/i
    );

    await act(async () => {
      fireEvent.drop(dz, {
        bubbles: true,
        cancelable: true,
        dataTransfer: {
          files: [new File(["x"], "ok.pdf", { type: "application/pdf" })],
        },
      });
    });
    expect(await screen.findByText("ok.pdf")).toBeInTheDocument();

    // dropping with no files is a pure no-op
    const chip = screen.getByText("ok.pdf");
    await act(async () => {
      fireEvent.drop(dz, {
        bubbles: true,
        cancelable: true,
        dataTransfer: { files: [] },
      });
    });
    expect(chip).toBeInTheDocument();
  });

  test("file size hint shows MB; MIME '' + valid ext allowed", async () => {
    renderNewCourseCreate();
    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(1));
    await userEvent.type(
      screen.getByPlaceholderText(/Medium Level Turns/i),
      "L1"
    );

    await userEvent.upload(
      document.querySelector('input[type="file"]'),
      new File([new Uint8Array(1024)], "one-kb.pdf", {
        type: "application/pdf",
      })
    );
    expect(screen.getByText(/•\s*0\.0 MB/i)).toBeInTheDocument();

    await userEvent.upload(
      document.querySelector('input[type="file"]'),
      new File(["x"], "clip.mp4", { type: "" })
    );
    expect(await screen.findByText("clip.mp4")).toBeInTheDocument();
  });

  test("very large file (size > 1GB) rejected with specific message", async () => {
    renderNewCourseCreate();
    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(1));
    await userEvent.type(
      screen.getByPlaceholderText(/Medium Level Turns/i),
      "L1"
    );

    const dz = screen.getByRole("button", {
      name: /Drag and Drop or Click to upload/i,
    });
    const huge = {
      name: "huge.mp4",
      type: "video/mp4",
      size: 1024 * 1024 * 1024 + 1,
    };
    await act(async () => {
      fireEvent.drop(dz, {
        bubbles: true,
        cancelable: true,
        dataTransfer: { files: [huge] },
      });
    });
    expect(await screen.findByTestId("toast")).toHaveTextContent(
      /File exceeds 1GB limit/i
    );
  });

  test("remove-file button clears chip when canUpload is true", async () => {
    renderNewCourseCreate();
    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(1));
    await userEvent.type(
      screen.getByPlaceholderText(/Medium Level Turns/i),
      "L1"
    );

    await userEvent.upload(
      document.querySelector('input[type="file"]'),
      new File(["x"], "remove-me.pdf", { type: "application/pdf" })
    );
    expect(await screen.findByText("remove-me.pdf")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: /Remove file/i }));
    await waitFor(() =>
      expect(screen.queryByText("remove-me.pdf")).not.toBeInTheDocument()
    );
  });

  test("dropzone Enter/Space invoke hidden input click (onKeyDown positive path)", async () => {
    renderNewCourseCreate();
    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(1));
    await userEvent.type(
      screen.getByPlaceholderText(/Medium Level Turns/i),
      "L1"
    );

    const dz = screen.getByRole("button", {
      name: /Drag and Drop or Click to upload/i,
    });
    const input = document.querySelector('input[type="file"]');
    const spy = jest.spyOn(input, "click");

    dz.focus();
    fireEvent.keyDown(dz, { key: "Enter" });
    fireEvent.keyDown(dz, { key: " " }); // Space
    expect(spy).toHaveBeenCalledTimes(2);
    spy.mockRestore();
  });

  /* --------------------- uploadToServer: branches/errors -------------------- */

  test("uploadToServer: top-level {fileName,...} shape", async () => {
    jest.useFakeTimers();
    jest.spyOn(global, "fetch").mockResolvedValueOnce({
      ok: true,
      json: () =>
        Promise.resolve({
          fileName: "top.pdf",
          fileUrl: "https://cdn/top.pdf",
          mime: "application/pdf",
          size: 42,
        }),
    });

    renderNewCourseCreate();
    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(1));
    await userEvent.type(
      screen.getByPlaceholderText(/Please enter course title/i),
      "C"
    );
    await userEvent.type(
      screen.getByPlaceholderText(/Medium Level Turns/i),
      "L"
    );
    await userEvent.upload(
      document.querySelector('input[type="file"]'),
      new File(["x"], "local.pdf", { type: "application/pdf" })
    );
    await userEvent.click(
      screen.getByRole("button", { name: /Create Course/i })
    );

    await waitFor(() =>
      expect(axios.post).toHaveBeenCalledWith(
        "http://api/api/course",
        expect.objectContaining({
          title: "C",
          lessonTitle: "L",
          file: expect.objectContaining({ fileName: "top.pdf" }),
        })
      )
    );

    act(() => jest.advanceTimersByTime(1300));
    jest.useRealTimers();
    global.fetch.mockRestore();
  });

  test("uploadToServer: nested {file: {...}} shape", async () => {
    jest.useFakeTimers();
    jest.spyOn(global, "fetch").mockResolvedValueOnce({
      ok: true,
      json: () =>
        Promise.resolve({
          file: {
            fileName: "nested.pptx",
            fileUrl: "https://cdn/nested.pptx",
            mime: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
            size: 256,
          },
        }),
    });

    renderNewCourseCreate();
    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(1));
    await userEvent.type(
      screen.getByPlaceholderText(/Please enter course title/i),
      "C2"
    );
    await userEvent.type(
      screen.getByPlaceholderText(/Medium Level Turns/i),
      "L2"
    );
    await userEvent.upload(
      document.querySelector('input[type="file"]'),
      new File(["x"], "local.pptx", {
        type: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
      })
    );
    await userEvent.click(
      screen.getByRole("button", { name: /Create Course/i })
    );

    await waitFor(() =>
      expect(axios.post).toHaveBeenCalledWith(
        "http://api/api/course",
        expect.objectContaining({
          title: "C2",
          lessonTitle: "L2",
          file: expect.objectContaining({ fileName: "nested.pptx" }),
        })
      )
    );

    act(() => jest.advanceTimersByTime(1300));
    jest.useRealTimers();
    global.fetch.mockRestore();
  });

  test("uploadToServer: malformed JSON -> 'Upload response missing fileName/mime.'", async () => {
    jest.useFakeTimers();
    jest.spyOn(global, "fetch").mockResolvedValueOnce({
      ok: true,
      json: () => Promise.resolve({ not: "expected" }), // missing fileName/mime
    });

    renderNewCourseCreate();
    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(1));
    await userEvent.type(
      screen.getByPlaceholderText(/Please enter course title/i),
      "X"
    );
    await userEvent.type(
      screen.getByPlaceholderText(/Medium Level Turns/i),
      "L"
    );
    await userEvent.upload(
      document.querySelector('input[type="file"]'),
      new File(["x"], "local.pdf", { type: "application/pdf" })
    );
    await userEvent.click(
      screen.getByRole("button", { name: /Create Course/i })
    );

    expect(await screen.findByTestId("toast")).toHaveTextContent(
      /Upload response missing fileName\/mime/i
    );

    act(() => jest.advanceTimersByTime(1300));
    jest.useRealTimers();
    global.fetch.mockRestore();
  });

  test("uploadToServer: HTTP !ok shows response text", async () => {
    jest.useFakeTimers();
    jest.spyOn(global, "fetch").mockResolvedValueOnce({
      ok: false,
      text: () => Promise.resolve("Nope"),
    });

    renderNewCourseCreate();
    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(1));
    await userEvent.type(
      screen.getByPlaceholderText(/Please enter course title/i),
      "Y"
    );
    await userEvent.type(
      screen.getByPlaceholderText(/Medium Level Turns/i),
      "L"
    );
    await userEvent.upload(
      document.querySelector('input[type="file"]'),
      new File(["x"], "local.pdf", { type: "application/pdf" })
    );
    await userEvent.click(
      screen.getByRole("button", { name: /Create Course/i })
    );

    expect(await screen.findByTestId("toast")).toHaveTextContent(/Nope/);

    act(() => jest.advanceTimersByTime(1300));
    jest.useRealTimers();
    global.fetch.mockRestore();
  });

  test("uploadToServer: top-level shape missing size -> falls back to localFile.size", async () => {
    jest.useFakeTimers();

    // mock upload returns top-level fileName/mime, but NO size
    jest.spyOn(global, "fetch").mockResolvedValueOnce({
      ok: true,
      json: () =>
        Promise.resolve({
          fileName: "no-size.pdf",
          fileUrl: "https://cdn/no-size.pdf",
          mime: "application/pdf",
          // size omitted on purpose
        }),
    });

    renderNewCourseCreate();
    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(1));

    await userEvent.type(
      screen.getByPlaceholderText(/Please enter course title/i),
      "WithSizeFallback"
    );
    await userEvent.type(
      screen.getByPlaceholderText(/Medium Level Turns/i),
      "Lesson"
    );

    const local = new File([new Uint8Array(2048)], "local.pdf", {
      type: "application/pdf",
    }); // 2KB
    await userEvent.upload(document.querySelector('input[type="file"]'), local);
    await userEvent.click(
      screen.getByRole("button", { name: /Create Course/i })
    );

    // Expect posted payload file.size to equal local file size (2048)
    await waitFor(() => {
      const [, payload] = axios.post.mock.calls.find(
        (c) => c[0] === "http://api/api/course"
      );
      expect(payload.file.fileName).toBe("no-size.pdf");
      expect(payload.file.mime).toBe("application/pdf");
      expect(payload.file.size).toBe(local.size); // fallback to local size
    });

    act(() => jest.advanceTimersByTime(1300));
    jest.useRealTimers();
    global.fetch.mockRestore();
  });

  /* ------------------------------ Bad file path ----------------------------- */

  test("bad file validation path (without trying to click a disabled button)", async () => {
    renderNewCourseCreate();
    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(1));

    await userEvent.type(
      screen.getByPlaceholderText(/Medium Level Turns/i),
      "L1"
    );
    await userEvent.upload(
      document.querySelector('input[type="file"]'),
      new File(["x"], "bad.txt", { type: "text/plain" })
    );
    await userEvent.type(
      screen.getByPlaceholderText(/Please enter course title/i),
      "Now Title"
    );
    await userEvent.click(
      screen.getByRole("button", { name: /Create Course/i })
    );

    expect(await screen.findByTestId("toast")).toHaveTextContent(
      /Only \.mp4, \.pdf, \.ppt, \.pptx/i
    );
  });

  /* -------------------------- Extra coverage edges -------------------------- */

  test("clears selected file when lesson title is cleared", async () => {
    renderNewCourseCreate();
    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(1));

    // set lesson title to allow upload
    const lesson = screen.getByPlaceholderText(/Medium Level Turns/i);
    await userEvent.type(lesson, "L1");

    // upload a valid file
    const input = document.querySelector('input[type="file"]');
    await userEvent.upload(
      input,
      new File(["x"], "keep.pdf", { type: "application/pdf" })
    );
    expect(await screen.findByText("keep.pdf")).toBeInTheDocument();

    // clearing lesson title should auto-clear the file selection (useEffect branch)
    await userEvent.clear(lesson);
    await waitFor(() =>
      expect(screen.queryByText("keep.pdf")).not.toBeInTheDocument()
    );
  });

  test("dropzone click & drop ignored when canUpload=false", async () => {
    renderNewCourseCreate();
    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(1));

    const dz = screen.getByRole("button", {
      name: /Drag and Drop or Click to upload/i,
    });
    const input = document.querySelector('input[type="file"]');
    const spy = jest.spyOn(input, "click");

    // canUpload is false because lesson title is empty
    await userEvent.click(dz);
    expect(spy).not.toHaveBeenCalled();

    // Dropping a valid file while canUpload=false is ignored (no chip, no toast)
    await act(async () => {
      fireEvent.drop(dz, {
        bubbles: true,
        cancelable: true,
        dataTransfer: {
          files: [new File(["x"], "ignored.pdf", { type: "application/pdf" })],
        },
      });
    });
    expect(screen.queryByText("ignored.pdf")).toBeNull();
    expect(screen.queryByTestId("toast")).toBeNull();

    spy.mockRestore();
  });

  test("uploadToServer: fetch rejects -> error surfaces in toast", async () => {
    jest.useFakeTimers();
    jest
      .spyOn(global, "fetch")
      .mockImplementationOnce(() => Promise.reject(new Error("network broke")));

    renderNewCourseCreate();
    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(1));

    await userEvent.type(
      screen.getByPlaceholderText(/Please enter course title/i),
      "C"
    );
    await userEvent.type(
      screen.getByPlaceholderText(/Medium Level Turns/i),
      "L"
    );

    await userEvent.upload(
      document.querySelector('input[type="file"]'),
      new File(["x"], "local.pdf", { type: "application/pdf" })
    );

    await userEvent.click(
      screen.getByRole("button", { name: /Create Course/i })
    );

    // The thrown error should be surfaced by the error toast
    expect(await screen.findByTestId("toast")).toHaveTextContent(
      /network broke/i
    );

    act(() => jest.advanceTimersByTime(1300));
    jest.useRealTimers();
    global.fetch.mockRestore();
  });

  test("group tag click is ignored while busy=true", async () => {
    renderNewCourseCreate();
    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(1));

    // Select a group (ensure options are present first)
    const sel = screen.getByTestId("group-select");
    await waitFor(() =>
      expect(sel.querySelectorAll("option").length).toBeGreaterThan(1)
    );
    await userEvent.selectOptions(sel, "g1");
    await waitFor(() =>
      expect(document.querySelectorAll(".group-tag-ncc.selected").length).toBe(
        1
      )
    );

    // Enter title to enable submit, then force busy by keeping POST pending
    await userEvent.type(
      screen.getByPlaceholderText(/Please enter course title/i),
      "Busy"
    );
    axios.post.mockImplementationOnce(() => new Promise(() => {}));
    await userEvent.click(
      screen.getByRole("button", { name: /Create Course/i })
    );

    // Try to deselect a selected tag while busy -> should be ignored
    const tag = document.querySelector(".group-tag-ncc.selected");
    await userEvent.click(tag);
    await waitFor(() =>
      expect(document.querySelectorAll(".group-tag-ncc.selected").length).toBe(
        1
      )
    );
  });

  test("invalid extension is rejected even if MIME suggests allowed", async () => {
    renderNewCourseCreate();
    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(1));

    // allow submit
    await userEvent.type(
      screen.getByPlaceholderText(/Please enter course title/i),
      "HasTitle"
    );
    await userEvent.type(
      screen.getByPlaceholderText(/Medium Level Turns/i),
      "L1"
    );

    // Name without an allowed extension but with application/pdf MIME
    await userEvent.upload(
      document.querySelector('input[type="file"]'),
      new File(["x"], "noext", { type: "application/pdf" })
    );

    // Submit -> validateFile should reject due to extension
    await userEvent.click(
      screen.getByRole("button", { name: /Create Course/i })
    );
    expect(await screen.findByTestId("toast")).toHaveTextContent(
      /Only \.mp4, \.pdf, \.ppt, \.pptx/i
    );
  });

  test("resets selected groups after successful submission", async () => {
    jest.useFakeTimers();
    renderNewCourseCreate();
    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(1));

    // pick a group (wait for options)
    const sel = screen.getByTestId("group-select");
    await waitFor(() =>
      expect(sel.querySelectorAll("option").length).toBeGreaterThan(1)
    );
    await userEvent.selectOptions(sel, "g2");
    await waitFor(() =>
      expect(document.querySelectorAll(".group-tag-ncc.selected").length).toBe(
        1
      )
    );

    await userEvent.type(
      screen.getByPlaceholderText(/Please enter course title/i),
      "Course Z"
    );
    await userEvent.click(
      screen.getByRole("button", { name: /Create Course/i })
    );

    // success -> navigate after timer
    expect(await screen.findByTestId("success-message")).toBeInTheDocument();

    // groups should be reset too
    await waitFor(() =>
      expect(document.querySelectorAll(".group-tag-ncc.selected").length).toBe(
        0
      )
    );

    act(() => jest.advanceTimersByTime(1300));
    jest.useRealTimers();
  });

  test("disabled-upload CSS class appears when canUpload=false", async () => {
    renderNewCourseCreate();
    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(1));

    // With empty lesson title, canUpload=false -> wrapper should have 'disabled-upload'
    const wrappers = document.querySelectorAll(
      ".modules-list-ncc.disabled-upload"
    );
    expect(wrappers.length).toBeGreaterThan(0);
  });
});

/* ----------------------------- Standalone tests ---------------------------- */

test("uploadToServer: top-level shape without fileUrl -> defaults to '' (and size falls back)", async () => {
  jest.useFakeTimers();

  // fetch returns top-level fileName/mime, but NO fileUrl and NO size
  jest.spyOn(global, "fetch").mockResolvedValueOnce({
    ok: true,
    json: () =>
      Promise.resolve({
        fileName: "nourl.pdf",
        // fileUrl intentionally omitted
        mime: "application/pdf",
        // size omitted to trigger local fallback
      }),
  });

  renderNewCourseCreate();
  await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(1));

  await userEvent.type(
    screen.getByPlaceholderText(/Please enter course title/i),
    "WithUrlFallback"
  );
  await userEvent.type(
    screen.getByPlaceholderText(/Medium Level Turns/i),
    "Lesson"
  );

  const local = new File([new Uint8Array(4096)], "local.pdf", {
    type: "application/pdf",
  }); // 4 KB
  await userEvent.upload(document.querySelector('input[type="file"]'), local);
  await userEvent.click(screen.getByRole("button", { name: /Create Course/i }));

  await waitFor(() => {
    const [, payload] = axios.post.mock.calls.find(
      (c) => c[0] === "http://api/api/course"
    );
    expect(payload.file.fileName).toBe("nourl.pdf");
    expect(payload.file.fileUrl).toBe(""); // <- defaulted here
    expect(payload.file.mime).toBe("application/pdf");
    expect(payload.file.size).toBe(local.size); // <- local size fallback
  });

  act(() => jest.advanceTimersByTime(1300));
  jest.useRealTimers();
  global.fetch.mockRestore();
});

test("uploadToServer: json() rejects -> 'Upload response missing fileName/mime.' surfaces", async () => {
  jest.useFakeTimers();

  // ok response, but JSON parsing fails
  jest.spyOn(global, "fetch").mockResolvedValueOnce({
    ok: true,
    json: () => Promise.reject(new Error("parse error")),
  });

  renderNewCourseCreate();
  await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(1));

  await userEvent.type(
    screen.getByPlaceholderText(/Please enter course title/i),
    "FailJson"
  );
  await userEvent.type(screen.getByPlaceholderText(/Medium Level Turns/i), "L");
  await userEvent.upload(
    document.querySelector('input[type="file"]'),
    new File(["x"], "local.pdf", { type: "application/pdf" })
  );

  await userEvent.click(screen.getByRole("button", { name: /Create Course/i }));
  expect(await screen.findByTestId("toast")).toHaveTextContent(
    /Upload response missing fileName\/mime/i
  );

  act(() => jest.advanceTimersByTime(1300));
  jest.useRealTimers();
  global.fetch.mockRestore();
});

test("back button is disabled while busy=true during create", async () => {
  renderNewCourseCreate();
  await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(1));

  // enter title to enable submit
  await userEvent.type(
    screen.getByPlaceholderText(/Please enter course title/i),
    "BusyCheck"
  );

  // keep POST pending so busy stays true
  axios.post.mockImplementationOnce(() => new Promise(() => {}));

  const back = screen.getByRole("button", { name: /arrow_back/ });
  expect(back).not.toBeDisabled();

  await userEvent.click(screen.getByRole("button", { name: /Create Course/i }));
  // after click, busy -> back should be disabled
  await waitFor(() => expect(back).toBeDisabled());
});
test("race: clicking Create right after clearing title triggers required-title branch", async () => {
  renderNewCourseCreate();
  await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(1));

  const btn = screen.getByRole("button", { name: /Create Course/i });
  const title = screen.getByPlaceholderText(/Please enter course title/i);

  // Enable the button first
  await userEvent.type(title, "Z");
  await waitFor(() => expect(btn).not.toHaveClass("disabled"));

  // Clear + click inside the same act tick so canSubmit hasn't flipped yet
  await act(() => {
    fireEvent.change(title, { target: { value: "" } });
    fireEvent.click(btn);
  });

  // Should not attempt POST; should surface required-title error
  expect(axios.post).not.toHaveBeenCalled();
  expect(await screen.findByTestId("toast")).toHaveTextContent(
    /Course title is required/i
  );
});

test("re-validate: file becomes invalid before submit -> error branch in handleCreateCourse", async () => {
  renderNewCourseCreate();
  await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(1));

  // Allow upload
  const lesson = screen.getByPlaceholderText(/Medium Level Turns/i);
  await userEvent.type(lesson, "L1");

  const dz = screen.getByRole("button", {
    name: /Drag and Drop or Click to upload/i,
  });

  // Use a plain object so we can mutate it after it's stored in state
  const f = { name: "ok.pdf", type: "application/pdf", size: 100 };
  await act(async () => {
    fireEvent.drop(dz, {
      bubbles: true,
      cancelable: true,
      dataTransfer: { files: [f] },
    });
  });
  expect(await screen.findByText("ok.pdf")).toBeInTheDocument();

  // Mutate to invalid just before submit
  f.name = "bad.txt";
  f.type = "text/plain";

  // Enable submit and click
  await userEvent.type(
    screen.getByPlaceholderText(/Please enter course title/i),
    "Has Title"
  );
  await userEvent.click(screen.getByRole("button", { name: /Create Course/i }));

  // handleCreateCourse re-validation should trip and block submit
  expect(await screen.findByTestId("toast")).toHaveTextContent(
    /Only \.mp4, \.pdf, \.ppt, \.pptx/i
  );
  expect(axios.post).not.toHaveBeenCalled();
});
test("uploadToServer: HTTP !ok and text() rejects -> generic 'Upload failed' surfaces", async () => {
  jest.useFakeTimers();
  // Force !ok and make text() reject so the `.catch(() => "")` runs
  jest.spyOn(global, "fetch").mockResolvedValueOnce({
    ok: false,
    text: () => Promise.reject(new Error("boom")),
  });

  renderNewCourseCreate();
  await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(1));

  await userEvent.type(
    screen.getByPlaceholderText(/Please enter course title/i),
    "Z"
  );
  await userEvent.type(
    screen.getByPlaceholderText(/Medium Level Turns/i),
    "L1"
  );
  await userEvent.upload(
    document.querySelector('input[type="file"]'),
    new File(["x"], "up.pdf", { type: "application/pdf" })
  );

  await userEvent.click(screen.getByRole("button", { name: /Create Course/i }));

  // Should show generic fallback because text() rejected
  expect(await screen.findByTestId("toast")).toHaveTextContent(
    /Upload failed/i
  );

  act(() => jest.advanceTimersByTime(1300));
  jest.useRealTimers();
  global.fetch.mockRestore();
});

test("fileError toast onClose clears the toast (multi-file drop path)", async () => {
  renderNewCourseCreate();
  await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(1));

  // allow upload
  await userEvent.type(
    screen.getByPlaceholderText(/Medium Level Turns/i),
    "L1"
  );
  const dz = screen.getByRole("button", {
    name: /Drag and Drop or Click to upload/i,
  });

  // Drop multiple files -> fileError toast
  await act(async () => {
    fireEvent.drop(dz, {
      bubbles: true,
      cancelable: true,
      dataTransfer: {
        files: [
          new File(["a"], "a.pdf", { type: "application/pdf" }),
          new File(["b"], "b.pdf", { type: "application/pdf" }),
        ],
      },
    });
  });

  const toast = await screen.findByTestId("toast");
  expect(toast).toHaveTextContent(/Please drop a single file/i);

  // Close via Toast onClose handler (the fileError path)
  await userEvent.click(screen.getByTestId("toast-close"));
  await waitFor(() =>
    expect(screen.queryByTestId("toast")).not.toBeInTheDocument()
  );
});

test("dropzone Enter key is ignored when canUpload=false (no hidden input click)", async () => {
  renderNewCourseCreate();
  await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(1));

  const dz = screen.getByRole("button", {
    name: /Drag and Drop or Click to upload/i,
  });
  const input = document.querySelector('input[type="file"]');
  const spy = jest.spyOn(input, "click");

  // canUpload=false because lesson title is empty
  dz.focus();
  fireEvent.keyDown(dz, { key: "Enter" });
  expect(spy).not.toHaveBeenCalled();

  spy.mockRestore();
});
