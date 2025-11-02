/**
 * @file addModule.test.js
 * @brief Unit tests for the AddModule modal (draft or upload-on-save).
 *
 * Covers:
 *  - Visibility & lifecycle reset
 *  - Validation (required title, duplicate title)
 *  - Upload gating: file input & DnD disabled until lessonTitle is non-empty
 *  - File validation: ext/MIME (incl. empty MIME), >1GB size, multi-file DnD
 *  - Drag-over preventDefault only when canUpload
 *  - Clear file when lessonTitle is cleared (effect)
 *  - Save flows:
 *      • draft-only (no uploadOnSave)
 *      • uploadOnSave success (server-shaped payload)
 *      • uploadOnSave failure (HTTP error + malformed JSON)
 *      • busy UI: "Saving…", disabled controls, backdrop ignored
 *  - Event containment (stopPropagation inside modal)
 *  - Re-pick same file after clearing (input `key` behavior)
 *  - Extra branches: extOk && !mimeOk (picker + DnD), uploadOnSave w/ no file,
 *    DnD no files, remove-file disabled while busy, uploadOnSave JSON fallbacks (fileUrl/size),
 *    and auth headers injection.
 */

import React from "react";
import {
  render,
  screen,
  fireEvent,
  within,
  cleanup,
  waitFor,
  act,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";

// Suppress expected console.error outputs during tests
const __origConsoleError = console.error;
beforeEach(() => {
  jest.spyOn(console, "error").mockImplementation((...args) => {
    const first = args[0];
    const msg = first && (first.message || String(first));

    // React act() / state-update warnings
    if (
      /not wrapped in act|ReactDOMTestUtils\.act|Warning:.*(update|layout|act)/i.test(
        msg
      )
    ) {
      return;
    }
    // Expected error objects thrown in specific tests:
    if (first instanceof Error) {
      if (first.message === "Oops") return; // simulated HTTP 500 branch
      if (first.message === "Upload response missing fileName/mime.") return; // malformed JSON branch
    }

    // Everything else → surface it
    __origConsoleError(...args);
  });
});
// Restore original console.error after tests

let AddModule;

const ALLOWED_BANNER_RX =
  /Only \.mp4, \.pdf, \.ppt, \.pptx files are allowed\./i;

const mount = (props = {}) => {
  if (!AddModule) {
    // eslint-disable-next-line global-require
    AddModule = require("../components/addModule").default;
  }
  const defaults = {
    visible: true,
    courseId: "c1",
    existingTitles: [],
    onClose: jest.fn(),
    onAddDraft: jest.fn(),
  };
  const utils = render(<AddModule {...defaults} {...props} />);
  return { ...defaults, ...props, ...utils };
};
// Cleanup
afterEach(() => {
  cleanup();
  jest.restoreAllMocks();
  if (global.fetch && "mockClear" in global.fetch) global.fetch.mockClear();
});

const makeFile = (name, type = "application/pdf", content = "x") =>
  new File([content], name, { type });
// Getters  
const getModuleTitle = () => screen.getByPlaceholderText(/Eg\. Pre Solo/i);

const getLessonTitle = () =>
  screen.getByPlaceholderText(/Eg\. Medium Level Turns/i);

const getSaveBtn = () => screen.getByRole("button", { name: /^Save$/i });
// Close button within a specific container
const getCloseBtn = (container) =>
  within(container.querySelector(".amodal")).getByRole("button", {
    name: /Close/i,
  });

const getUpload = () => document.querySelector(".amodal-upload");
const getFileInput = () => getUpload().querySelector("input[type='file']");

describe("AddModule modal", () => {
  // Visibility & lifecycle reset

  test("renders nothing when visible=false", () => {
    mount({ visible: false });
    expect(screen.queryByText(/Add Module/i)).not.toBeInTheDocument();
  });

  test("resets state on open: clears titles, file, errors, banner, busy", async () => {
    const { rerender } = mount();

    // cause some errors
    await userEvent.click(getSaveBtn());
    expect(
      await screen.findByText(/Module title is required\./i)
    ).toBeInTheDocument();

    // set titles + file
    await userEvent.type(getModuleTitle(), "Pre Solo");
    await userEvent.type(getLessonTitle(), "Lesson");
    await userEvent.upload(
      getFileInput(),
      makeFile("ok.pdf", "application/pdf")
    );
    expect(await screen.findByText("ok.pdf")).toBeInTheDocument();

    // close then reopen
    rerender(
      <AddModule
        visible={false}
        existingTitles={[]}
        onClose={jest.fn()}
        onAddDraft={jest.fn()}
      />
    );
    rerender(
      <AddModule
        visible={true}
        existingTitles={[]}
        onClose={jest.fn()}
        onAddDraft={jest.fn()}
      />
    );

    // state cleared
    expect(await screen.findByText(/Add Module/i)).toBeInTheDocument();
    expect(getModuleTitle()).toHaveValue("");
    expect(getLessonTitle()).toHaveValue("");
    expect(screen.queryByText("ok.pdf")).not.toBeInTheDocument();
    expect(
      screen.queryByText(/Module title is required\./i)
    ).not.toBeInTheDocument();
  });

 // validation: required title, duplicate title

  test("requires module title", async () => {
    const { onAddDraft } = mount();
    await userEvent.click(getSaveBtn());
    expect(
      await screen.findByText(/Module title is required\./i)
    ).toBeInTheDocument();
    expect(onAddDraft).not.toHaveBeenCalled();
  });
// duplicate title detection
  test("prevents duplicate titles (case/whitespace/Unicode-insensitive)", async () => {
    mount({ existingTitles: ["  Pre Solo  "] });
    await userEvent.type(getModuleTitle(), " pre solo ");
    await userEvent.click(getSaveBtn());
    expect(
      await screen.findByText(/already exists in this course\./i)
    ).toBeInTheDocument();
    expect(getModuleTitle().className).toMatch(/is-invalid/);
  });
// clears duplicate error when user edits the title
  test("clears duplicate error when user edits the title", async () => {
    mount({ existingTitles: ["Pre Solo"] });
    await userEvent.type(getModuleTitle(), "Pre Solo");
    await userEvent.click(getSaveBtn());
    expect(
      await screen.findByText(/already exists in this course/i)
    ).toBeInTheDocument();

    await userEvent.type(getModuleTitle(), " X");
    await waitFor(() => {
      expect(
        screen.queryByText(/already exists in this course/i)
      ).not.toBeInTheDocument();
    });
    expect(getModuleTitle().className).not.toMatch(/is-invalid/);
  });

// Upload gating: file input & DnD disabled until lessonTitle is non-empty

  test("file input disabled and DnD ignored until lessonTitle is non-empty", async () => {
    mount();

    const input = getFileInput();
    expect(input).toBeDisabled();

    // DnD ignored
    const upload = getUpload();
    await act(async () => {
      fireEvent.drop(upload, {
        bubbles: true,
        cancelable: true,
        dataTransfer: { files: [makeFile("briefing.pdf", "application/pdf")] },
      });
    });
    expect(screen.queryByText("briefing.pdf")).not.toBeInTheDocument();

    // Provide lesson title ⇒ enabled
    await userEvent.type(getLessonTitle(), "Has lesson");
    expect(getFileInput()).toBeEnabled();
  });

  test("dragover preventDefault only when canUpload (lessonTitle set)", async () => {
    mount();
    const upload = getUpload();

    // Without lessonTitle: should NOT prevent default
    const evt1 = new Event("dragover", { bubbles: true, cancelable: true });
    upload.dispatchEvent(evt1);
    expect(evt1.defaultPrevented).toBe(false);

    // With lessonTitle: now canUpload, should prevent default
    await userEvent.type(getLessonTitle(), "Ready");
    const evt2 = new Event("dragover", { bubbles: true, cancelable: true });
    upload.dispatchEvent(evt2);
    expect(evt2.defaultPrevented).toBe(true);
  });

 // File validation: ext/MIME (incl. empty MIME), >1GB size, multi-file DnD

  test("rejects invalid files (picker) then accepts valid; updates styling and banner", async () => {
    mount();
    await userEvent.type(getLessonTitle(), "L1");

    const upload = getUpload();
    const input = getFileInput();

    await userEvent.upload(input, makeFile("doc.txt", "text/plain"));
    expect(await screen.findByText(ALLOWED_BANNER_RX)).toBeInTheDocument();
    expect(upload.className).toMatch(/is-invalid/);

    await userEvent.upload(input, makeFile("slides.pdf", "application/pdf"));
    await waitFor(() => {
      expect(screen.queryByText(ALLOWED_BANNER_RX)).not.toBeInTheDocument();
    });
    expect(upload.className).not.toMatch(/is-invalid/);
  });
//  rejects invalid files (DnD) then accepts valid; updates styling and banner
  test("rejects invalid DnD then accepts valid DnD; updates styling and banner", async () => {
    mount();
    await userEvent.type(getLessonTitle(), "L1");

    const upload = getUpload();

    await act(async () => {
      fireEvent.drop(upload, {
        bubbles: true,
        cancelable: true,
        dataTransfer: { files: [makeFile("bad.txt", "text/plain")] },
      });
    });
    expect(await screen.findByText(ALLOWED_BANNER_RX)).toBeInTheDocument();
    expect(upload.className).toMatch(/is-invalid/);

    await act(async () => {
      fireEvent.drop(upload, {
        bubbles: true,
        cancelable: true,
        dataTransfer: { files: [makeFile("clip.mp4", "video/mp4")] },
      });
    });
    await waitFor(() => {
      expect(screen.queryByText(ALLOWED_BANNER_RX)).not.toBeInTheDocument();
    });
    expect(upload.className).not.toMatch(/is-invalid/);
  });
//  multi-file DnD shows "Please drop a single file." and clears selection
  test("DnD with multiple files shows 'Please drop a single file.' and clears selection", async () => {
    mount();
    await userEvent.type(getLessonTitle(), "L1");

    const upload = getUpload();

    await act(async () => {
      fireEvent.drop(upload, {
        bubbles: true,
        cancelable: true,
        dataTransfer: {
          files: [
            makeFile("a.pdf", "application/pdf"),
            makeFile("b.pdf", "application/pdf"),
          ],
        },
      });
    });

    expect(
      await screen.findByText(/Please drop a single file\./i)
    ).toBeInTheDocument();
    expect(screen.queryByText("a.pdf")).not.toBeInTheDocument();
    expect(screen.queryByText("b.pdf")).not.toBeInTheDocument();
  });
// size >1GB rejected with explicit banner
  test("size > 1GB rejected with explicit banner", async () => {
    mount();
    await userEvent.type(getLessonTitle(), "L1");

    const big = makeFile("huge.mp4", "video/mp4");
    Object.defineProperty(big, "size", { value: 1024 * 1024 * 1024 + 1 });
    await userEvent.upload(getFileInput(), big);

    expect(
      await screen.findByText(/File exceeds 1GB limit\./i)
    ).toBeInTheDocument();
    expect(screen.queryByText(/huge\.mp4/i)).not.toBeInTheDocument();
  });
//  extension OK but MIME empty string (picker)
  test('accepts valid extension when MIME is empty string (type === "")', async () => {
    mount();
    await userEvent.type(getLessonTitle(), "L1");

    const f = new File(["x"], "video.mp4", { type: "" });
    await userEvent.upload(getFileInput(), f);

    await waitFor(() => {
      expect(screen.queryByText(ALLOWED_BANNER_RX)).toBeNull();
    });
    expect(screen.getByText("video.mp4")).toBeInTheDocument();
  });

 

  test("rejects allowed extension but disallowed MIME (picker path)", async () => {
    mount();
    await userEvent.type(getLessonTitle(), "L1");

    const f = new File(["x"], "looks-like-a-pdf.pdf", { type: "text/plain" });
    await userEvent.upload(getFileInput(), f);

    expect(await screen.findByText(ALLOWED_BANNER_RX)).toBeInTheDocument();
    expect(
      screen.queryByText(/looks-like-a-pdf\.pdf/i)
    ).not.toBeInTheDocument();
    expect(getUpload().className).toMatch(/is-invalid/);
  });
//  rejects allowed extension but disallowed MIME (drag-drop path)
  test("rejects allowed extension but disallowed MIME (drag-drop path)", async () => {
    mount();
    await userEvent.type(getLessonTitle(), "L1");

    await act(async () => {
      fireEvent.drop(getUpload(), {
        bubbles: true,
        cancelable: true,
        dataTransfer: {
          files: [
            new File(["x"], "video.mp4", { type: "application/octet-stream" }),
          ],
        },
      });
    });
// exception banner shown
    expect(await screen.findByText(ALLOWED_BANNER_RX)).toBeInTheDocument();
    expect(screen.queryByText(/video\.mp4/i)).not.toBeInTheDocument();
    expect(getUpload().className).toMatch(/is-invalid/);
  });

  /* ------------------------ Effect: clear file when lesson title cleared ------------------------ */

  test("clears selected file when lessonTitle becomes empty", async () => {
    mount();
    await userEvent.type(getLessonTitle(), "Has lesson");
    await userEvent.upload(
      getFileInput(),
      makeFile("ok.pdf", "application/pdf")
    );
    expect(await screen.findByText("ok.pdf")).toBeInTheDocument();

    await userEvent.clear(getLessonTitle());
    await waitFor(() => {
      expect(screen.queryByText("ok.pdf")).not.toBeInTheDocument();
    });
  });

 // Save flows: draft-only (no uploadOnSave)

  test("successful draft-only save trims fields, includes file if present, then closes", async () => {
    const onAddDraft = jest.fn();
    const onClose = jest.fn();
    mount({ onAddDraft, onClose });

    await userEvent.type(getModuleTitle(), "  My Title  ");
    await userEvent.type(getLessonTitle(), "  Lesson 1  ");
    await userEvent.upload(
      getFileInput(),
      makeFile("deck.ppt", "application/vnd.ms-powerpoint")
    );

    await userEvent.click(getSaveBtn());

    expect(onAddDraft).toHaveBeenCalledWith({
      title: "My Title",
      lessonTitle: "Lesson 1",
      file: expect.objectContaining({ name: "deck.ppt" }),
    });
    expect(onClose).toHaveBeenCalled();
  });
//  draft-only save with no file
  test('lesson title whitespace collapses to empty on save (uses `lessonTitle.trim() || ""`)', async () => {
    const onAddDraft = jest.fn();
    mount({ onAddDraft });
    await userEvent.type(getModuleTitle(), "Title A");
    await userEvent.type(getLessonTitle(), "     ");
    await userEvent.click(getSaveBtn());

    expect(onAddDraft).toHaveBeenCalledTimes(1);
    expect(onAddDraft.mock.calls[0][0]).toMatchObject({
      title: "Title A",
      lessonTitle: "",
    });
  });
// uses default existingTitles=[] when prop is undefined
  test("uses default existingTitles=[] when prop is undefined", async () => {
    const onAddDraft = jest.fn();
    mount({ existingTitles: undefined, onAddDraft });
    await userEvent.type(getModuleTitle(), "Unique Title");
    await userEvent.click(getSaveBtn());
    expect(onAddDraft).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(/already exists/i)).toBeNull();
  });

  test("title-required banner takes precedence over file error after invalid DnD then Save", async () => {
    mount();

    // NO module title to trigger title-required
    await userEvent.type(getLessonTitle(), "L1");

    // First drop invalid file to create file banner
    await act(async () => {
      fireEvent.drop(getUpload(), {
        bubbles: true,
        cancelable: true,
        dataTransfer: { files: [makeFile("bad.txt", "text/plain")] },
      });
    });
    expect(await screen.findByText(ALLOWED_BANNER_RX)).toBeInTheDocument();

    // Save ⇒ title-required should be shown; file error cleared (file was nulled on invalid)
    await userEvent.click(getSaveBtn());
    expect(
      await screen.findByText(/Module title is required\./i)
    ).toBeInTheDocument();
    expect(screen.queryByText(ALLOWED_BANNER_RX)).toBeNull();
    expect(getUpload().className).not.toMatch(/is-invalid/);
  });

 // Save flows: uploadOnSave success (server-shaped payload)

  test("uploadOnSave: success → passes server-shaped file meta to onAddDraft, shows busy UI", async () => {
    const jsonResp = {
      fileName: "server_deck.pptx",
      fileUrl: "https://cdn.example/abc",
      mime: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
      size: 12345,
    };

    let resolveFetch;
    const fetchPromise = new Promise((res) => (resolveFetch = res));
    jest.spyOn(global, "fetch").mockImplementation(() => fetchPromise);

    const onAddDraft = jest.fn();
    const onClose = jest.fn();
    const { container } = mount({
      uploadOnSave: true,
      uploadUrl: "/api/media/upload",
      getAuthHeaders: () => ({ Authorization: "Bearer X" }),
      onAddDraft,
      onClose,
    });

    await userEvent.type(getModuleTitle(), "Uploader");
    await userEvent.type(getLessonTitle(), "L");
    const localFile = makeFile(
      "deck.pptx",
      "application/vnd.openxmlformats-officedocument.presentationml.presentation"
    );
    await userEvent.upload(getFileInput(), localFile);

    await userEvent.click(getSaveBtn());
    expect(screen.getByRole("button", { name: /Saving…/i })).toBeDisabled();
    expect(getCloseBtn(container)).toBeDisabled();

    // Backdrop ignored while busy
    await userEvent.click(container.querySelector(".amodal-backdrop"));
    expect(onClose).not.toHaveBeenCalled();

    resolveFetch(
      Promise.resolve({
        ok: true,
        json: () => Promise.resolve(jsonResp),
      })
    );
// wait for uploadOnSave flow to complete
    await waitFor(() =>
      expect(onAddDraft).toHaveBeenCalledWith({
        title: "Uploader",
        lessonTitle: "L",
        file: {
          fileName: "server_deck.pptx",
          fileUrl: "https://cdn.example/abc",
          mime: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
          size: 12345,
        },
      })
    );
    expect(onClose).toHaveBeenCalled();
  });
// uploadOnSave passes file:null if no file selected
  test("uploadOnSave: HTTP failure → shows server text as banner, does not close", async () => {
    jest.spyOn(global, "fetch").mockResolvedValue({
      ok: false,
      status: 500,
      text: () => Promise.resolve("Oops"),
    });

    const onClose = jest.fn();
    mount({
      uploadOnSave: true,
      onClose,
    });

    await userEvent.type(getModuleTitle(), "Uploader");
    await userEvent.type(getLessonTitle(), "L");
    await userEvent.upload(
      getFileInput(),
      makeFile("briefing.pdf", "application/pdf")
    );

    await userEvent.click(getSaveBtn());

    expect(await screen.findByText(/Oops/i)).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });
// uploadOnSave: malformed JSON (missing fileName/mime) → error banner
  test("uploadOnSave: malformed JSON (missing fileName/mime) → error banner", async () => {
    jest.spyOn(global, "fetch").mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ notWhatWeWant: true }),
    });

    mount({ uploadOnSave: true });

    await userEvent.type(getModuleTitle(), "Uploader");
    await userEvent.type(getLessonTitle(), "L");
    await userEvent.upload(
      getFileInput(),
      makeFile("briefing.pdf", "application/pdf")
    );
    await userEvent.click(getSaveBtn());

    expect(
      await screen.findByText(/Upload response missing fileName\/mime\./i)
    ).toBeInTheDocument();
  });
// uploadOnSave with no file: skips upload and passes file:null
  test("uploadOnSave with no file: skips upload and passes file:null", async () => {
    const onAddDraft = jest.fn();
    const onClose = jest.fn();
    const fetchSpy = jest.spyOn(global, "fetch"); // should remain unused

    mount({ uploadOnSave: true, onAddDraft, onClose });

    await userEvent.type(getModuleTitle(), "NoFile");
    await userEvent.type(getLessonTitle(), "Lesson");
    await userEvent.click(getSaveBtn());

    expect(fetchSpy).not.toHaveBeenCalled();
    expect(onAddDraft).toHaveBeenCalledWith({
      title: "NoFile",
      lessonTitle: "Lesson",
      file: null,
    });
    expect(onClose).toHaveBeenCalled();
  });

// Event containment (stopPropagation inside modal)

  test("clicks inside modal do not close (stopPropagation); backdrop click closes", async () => {
    const onClose = jest.fn();
    const { container } = mount({ onClose });

    await userEvent.click(container.querySelector(".amodal"));
    expect(onClose).not.toHaveBeenCalled();

    await userEvent.click(container.querySelector(".amodal-backdrop"));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

// Drag-drop with no files is a no-op (early return)

  test("drag-drop with no files is a no-op (early return)", async () => {
    mount();
    await userEvent.type(getLessonTitle(), "L1");

    await act(async () => {
      fireEvent.drop(getUpload(), {
        bubbles: true,
        cancelable: true,
        dataTransfer: { files: [] },
      });
    });

    expect(screen.queryByText(ALLOWED_BANNER_RX)).toBeNull();
    expect(getUpload().className).not.toMatch(/is-invalid/);
  });

 // Re-pick same file after clearing (input `key` behavior)

  test("can re-pick the same file after clearing (input key changes)", async () => {
    mount();
    await userEvent.type(getLessonTitle(), "L1");

    const input = getFileInput();
    const f = makeFile("same.pdf", "application/pdf");

    await userEvent.upload(input, f);
    expect(await screen.findByText("same.pdf")).toBeInTheDocument();

    const removeBtn = screen.getByRole("button", { name: /Remove file/i });
    await userEvent.click(removeBtn);
    await waitFor(() => {
      expect(screen.queryByText("same.pdf")).not.toBeInTheDocument();
    });

    await userEvent.upload(getFileInput(), f);
    expect(await screen.findByText("same.pdf")).toBeInTheDocument();
  });

 // remove-file disabled while busy (uploadOnSave in-flight)

  test("remove-file button disabled while busy (uploadOnSave in-flight)", async () => {
    let resolveFetch;
    const fetchPromise = new Promise((res) => (resolveFetch = res));
    jest.spyOn(global, "fetch").mockImplementation(() => fetchPromise);

    mount({ uploadOnSave: true });

    await userEvent.type(getModuleTitle(), "Busy");
    await userEvent.type(getLessonTitle(), "L");
    const f = new File(["x"], "keep.pdf", { type: "application/pdf" });
    await userEvent.upload(getFileInput(), f);
    expect(await screen.findByText("keep.pdf")).toBeInTheDocument();

    await userEvent.click(getSaveBtn()); // busy=true now

    const removeBtn = screen.getByRole("button", { name: /Remove file/i });
    expect(removeBtn).toBeDisabled();

    await userEvent.click(removeBtn);
    expect(screen.getByText("keep.pdf")).toBeInTheDocument();

    resolveFetch(
      Promise.resolve({
        ok: true,
        json: () =>
          Promise.resolve({
            fileName: "server_keep.pdf",
            fileUrl: "https://cdn/x",
            mime: "application/pdf",
            size: 3,
          }),
      })
    );
  });

 // uploadOnSave JSON fallbacks (fileUrl/size), and auth headers injection

  test("uploadOnSave: missing fileUrl & size → falls back to '' and localFile.size; sends auth headers", async () => {
    // Local file with known byte length
    const localContent = "abcde"; 
    const localFile = new File([localContent], "briefing.pdf", {
      type: "application/pdf",
    });

    const fetchSpy = jest
      .spyOn(global, "fetch")
      .mockImplementation((url, opts) => {
        // Headers merged from getAuthHeaders
        expect(opts.headers).toMatchObject({
          Authorization: "Bearer token123",
        });
        // Content-Type should not be manually set when using FormData
        expect(opts.headers["Content-Type"]).toBeUndefined();

        return Promise.resolve({
          ok: true,
          json: () =>
            Promise.resolve({
              fileName: "server_briefing.pdf",
              // fileUrl intentionally missing
              mime: "application/pdf",
              // size intentionally missing
            }),
        });
      });

    const onAddDraft = jest.fn();
    mount({
      uploadOnSave: true,
      onAddDraft,
      getAuthHeaders: () => ({ Authorization: "Bearer token123" }),
    });

    await userEvent.type(getModuleTitle(), "Uploader2");
    await userEvent.type(getLessonTitle(), "L2");
    await userEvent.upload(getFileInput(), localFile);
    await userEvent.click(getSaveBtn());

    await waitFor(() => expect(onAddDraft).toHaveBeenCalled());

    const payload = onAddDraft.mock.calls[0][0];
    expect(payload).toMatchObject({
      title: "Uploader2",
      lessonTitle: "L2",
      file: {
        fileName: "server_briefing.pdf",
        fileUrl: "", // fallback exercised
        mime: "application/pdf",
        size: localContent.length, // fallback to local file size
      },
    });

    expect(fetchSpy).toHaveBeenCalled();
  });
// Re-validates file at save time and sets file error + banner (size becomes >1GB)
  test("re-validates file at save time and sets file error + banner (size becomes >1GB)", async () => {
    const onAddDraft = jest.fn();
    mount({ onAddDraft, existingTitles: [] }); // ensure unique title → no banner yet

    // Provide valid titles so 'b' starts empty (ensures the 'if (!b) b = v.message' runs)
    await userEvent.type(getModuleTitle(), "Unique Module");
    await userEvent.type(getLessonTitle(), "Unique Lesson");

    // Pick a valid file (passes at pick-time)
    const f = makeFile("ok.pdf", "application/pdf");
    await userEvent.upload(getFileInput(), f);
    await screen.findByText("ok.pdf");

    // AFTER selection, spoof file size to > 1GB so validate() fails specifically at save-time
    Object.defineProperty(f, "size", { value: 1024 * 1024 * 1024 + 1 });

    // Click Save ⇒ validate() should set e.file and banner (lines 163–164)
    await userEvent.click(getSaveBtn());

    // Save should be blocked (no onAddDraft), banner shown, chip remains
    expect(
      await screen.findByText(/File exceeds 1GB limit\./i)
    ).toBeInTheDocument();
    expect(onAddDraft).not.toHaveBeenCalled();
    expect(screen.getByText("ok.pdf")).toBeInTheDocument(); // file not cleared by validate()
  });
});
