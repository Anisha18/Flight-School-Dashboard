// addLesson.test.js
/**
 * @file addLesson.test.js
 * @summary UI tests for AddLesson modal (draft-only flow) — updated for PPT/PPTX,
 *          title-gated uploads, slide-conversion hint, busy/error branches, and 1GB limit.
 */

import React from "react";
import {
  render,
  screen,
  waitFor,
  fireEvent,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import AddLesson from "../components/addLesson";

/* -------------------------- Silence benign console noise -------------------------- */
/* Keep real failures visible; mute common React test warnings (e.g., act(...)) */
const originalConsoleError = console.error;
beforeAll(() => {
  jest.spyOn(console, "error").mockImplementation((...args) => {
    const msg = args[0] && String(args[0]);
    if (
      /not wrapped in act|ReactDOMTestUtils\.act|Warning:.*(update|layout|act)/i.test(
        msg
      )
    ) {
      return; // swallow only the known noisy warnings
    }
    originalConsoleError(...args); // surface everything else
  });
});
afterAll(() => {
  console.error.mockRestore();
});

/* ----------------------------- Helpers & Fixtures ----------------------------- */

const mkFile = (name, type = "") => new File(["dummy"], name, { type });

const renderAddLesson = (props = {}) => {
  const {
    visible = true,
    existingTitles = [],
    onClose = jest.fn(),
    onAddDraft = jest.fn(),
  } = props;

  return {
    onClose,
    onAddDraft,
    ...render(
      <AddLesson
        visible={visible}
        existingTitles={existingTitles}
        onClose={onClose}
        onAddDraft={onAddDraft}
      />
    ),
  };
};

const getTitleInput = () =>
  screen.getByPlaceholderText(/Eg\. Medium Level Turns/i);

const getSaveBtn = () => screen.getByRole("button", { name: /save/i });

const getCloseBtn = () => screen.getByRole("button", { name: /close/i });

const getUploadArea = () => {
  const el = document.querySelector(".amodal-upload");
  if (!el) throw new Error("Upload area (.amodal-upload) not found");
  return el;
};

const getFileInput = () => {
  const area = getUploadArea();
  const input = area.querySelector('input[type="file"]');
  if (!input) throw new Error("File input not found inside upload area");
  return input;
};

// Updated banner to include .ppt and .pptx.
const bannerRx = /Only \.mp4, \.pdf, \.ppt, \.pptx files are allowed/i;

/* --------------------------------- Test Suite -------------------------------- */

describe("AddLesson modal", () => {
  /* ---------------------------- Visibility & lifecycle ---------------------------- */

  it("does not render when visible=false", () => {
    renderAddLesson({ visible: false });
    expect(screen.queryByText(/Add Lesson/i)).not.toBeInTheDocument();
  });

  it("resets title, file, errors and banner when reopened", async () => {
    const { rerender } = renderAddLesson();

    // Trigger a validation error (populate banner + errors)
    await userEvent.click(getSaveBtn());
    expect(
      await screen.findByText(/Lesson title is required/i)
    ).toBeInTheDocument();

    // Type and attach a file
    await userEvent.type(getTitleInput(), "Temp");
    await userEvent.upload(
      getFileInput(),
      mkFile("lecture.pdf", "application/pdf")
    );
    expect(await screen.findByText("lecture.pdf")).toBeInTheDocument();

    // Close then reopen
    rerender(
      <AddLesson
        visible={false}
        existingTitles={[]}
        onClose={jest.fn()}
        onAddDraft={jest.fn()}
      />
    );
    rerender(
      <AddLesson
        visible={true}
        existingTitles={[]}
        onClose={jest.fn()}
        onAddDraft={jest.fn()}
      />
    );

    // All prior state cleared
    await screen.findByText(/Add Lesson/i);
    expect(
      screen.queryByText(/Lesson title is required/i)
    ).not.toBeInTheDocument();
    expect(screen.queryByText("lecture.pdf")).not.toBeInTheDocument();
    expect(getTitleInput()).toHaveValue("");
  });

  /* ----------------------------- Validation & banners ---------------------------- */

  it("shows banner when title is missing", async () => {
    renderAddLesson();
    await userEvent.click(getSaveBtn());
    expect(
      await screen.findByText(/Lesson title is required/i)
    ).toBeInTheDocument();
  });

  it("shows title clash banner when title already exists (case/space-insensitive)", async () => {
    renderAddLesson({ existingTitles: ["  medium level turns  ", "Intro"] });
    await userEvent.type(getTitleInput(), "Medium Level Turns");
    await userEvent.click(getSaveBtn());
    expect(
      await screen.findByText(/A lesson with this title already exists/i)
    ).toBeInTheDocument();
  });

  it("clears inline title error and banner as the user types", async () => {
    renderAddLesson();
    await userEvent.click(getSaveBtn());
    expect(
      await screen.findByText(/Lesson title is required/i)
    ).toBeInTheDocument();

    await userEvent.type(getTitleInput(), "N");
    await waitFor(() => {
      expect(
        screen.queryByText(/Lesson title is required/i)
      ).not.toBeInTheDocument();
      expect(
        screen.queryByText(/A lesson with this title already exists/i)
      ).not.toBeInTheDocument();
    });
  });

  /* -------------------- Upload is disabled until title entered -------------------- */

  it("disables file input and DnD until a non-empty title is provided", async () => {
    renderAddLesson();

    // Initially disabled
    const input = getFileInput();
    expect(input).toBeDisabled();

    // Drag/drop ignored (no banner, no chip)
    const area = getUploadArea();
    fireEvent.dragOver(area, { preventDefault: () => {} });
    fireEvent.drop(area, {
      dataTransfer: { files: [mkFile("briefing.pdf", "application/pdf")] },
    });
    expect(screen.queryByText("briefing.pdf")).not.toBeInTheDocument();

    // Provide a title → input enabled
    await userEvent.type(getTitleInput(), "Has title");
    expect(getFileInput()).toBeEnabled();
  });

  /* -------------------------- File validation & transitions -------------------------- */

  it("rejects invalid files (extension or MIME) and shows banner; no chip rendered", async () => {
    renderAddLesson();
    await userEvent.type(getTitleInput(), "X"); // enable upload

    await userEvent.upload(
      getFileInput(),
      mkFile("malware.exe", "application/octet-stream")
    );
    expect(await screen.findByText(bannerRx)).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Remove file/i })
    ).not.toBeInTheDocument();

    const area = getUploadArea();
    fireEvent.dragOver(area, { preventDefault: () => {} });
    fireEvent.drop(area, {
      dataTransfer: { files: [mkFile("weird.xyz", "text/plain")] },
    });
    expect(screen.getByText(bannerRx)).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Remove file/i })
    ).not.toBeInTheDocument();
  });

  it("accepts allowed files picked via file input (MIME or empty MIME)", async () => {
    renderAddLesson();
    await userEvent.type(getTitleInput(), "T");

    await userEvent.upload(
      getFileInput(),
      mkFile("briefing.pdf", "application/pdf")
    );
    expect(await screen.findByText("briefing.pdf")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: /Remove file/i }));
    await userEvent.upload(getFileInput(), mkFile("camera.mp4", "")); // empty MIME allowed
    expect(await screen.findByText("camera.mp4")).toBeInTheDocument();
  });

  it("accepts allowed files via drag & drop", async () => {
    renderAddLesson();
    await userEvent.type(getTitleInput(), "T");

    const area = getUploadArea();
    const good = mkFile(
      "slides.pptx",
      "application/vnd.openxmlformats-officedocument.presentationml.presentation"
    );

    fireEvent.dragOver(area, { preventDefault: () => {} });
    fireEvent.drop(area, { dataTransfer: { files: [good] } });

    expect(await screen.findByText("slides.pptx")).toBeInTheDocument();
  });

  /**
   * After an invalid selection (which clears the file), Save with a valid title proceeds with file=null.
   */
  it("after an invalid file selection (cleared), Save with a valid title proceeds with file=null + _willConvertSlides=false", async () => {
    const { onAddDraft } = renderAddLesson();

    await userEvent.type(getTitleInput(), "Solid Title"); // enable upload
    await userEvent.upload(
      getFileInput(),
      mkFile("oops.exe", "application/octet-stream")
    );
    expect(await screen.findByText(bannerRx)).toBeInTheDocument();

    await userEvent.click(getSaveBtn());

    expect(onAddDraft).toHaveBeenCalledWith({
      title: "Solid Title",
      file: null,
      _willConvertSlides: false,
    });
  });

  it("clears file error + banner when switching from invalid to valid via <input>", async () => {
    renderAddLesson();
    await userEvent.type(getTitleInput(), "T");

    await userEvent.upload(
      getFileInput(),
      mkFile("bad.exe", "application/octet-stream")
    );
    expect(await screen.findByText(bannerRx)).toBeInTheDocument();

    await userEvent.upload(
      getFileInput(),
      mkFile("briefing.pdf", "application/pdf")
    );
    await screen.findByText("briefing.pdf");
    await waitFor(() => {
      expect(screen.queryByText(bannerRx)).not.toBeInTheDocument();
    });
  });

  it("clears file error + banner when switching from invalid to valid via drag & drop", async () => {
    renderAddLesson();
    await userEvent.type(getTitleInput(), "T");

    await userEvent.upload(
      getFileInput(),
      mkFile("virus.exe", "application/octet-stream")
    );
    expect(await screen.findByText(bannerRx)).toBeInTheDocument();

    const area = getUploadArea();
    fireEvent.dragOver(area, { preventDefault: () => {} });
    fireEvent.drop(area, {
      dataTransfer: {
        files: [
          mkFile(
            "slides.pptx",
            "application/vnd.openxmlformats-officedocument.presentationml.presentation"
          ),
        ],
      },
    });

    await screen.findByText("slides.pptx");
    await waitFor(() => {
      expect(screen.queryByText(bannerRx)).not.toBeInTheDocument();
    });
  });

  /* ----------------------------- EXTRA branch tests ----------------------------- */

  it("ignores drag & drop when no files are provided (onDrop early return)", async () => {
    renderAddLesson();
    await userEvent.type(getTitleInput(), "T");

    const area = getUploadArea();
    fireEvent.dragOver(area, { preventDefault: () => {} });
    fireEvent.drop(area, { dataTransfer: { files: [] } });
    expect(screen.queryByText(bannerRx)).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Remove file/i })
    ).not.toBeInTheDocument();
  });

  it("ignores file input change when no file selected (onPick early return)", async () => {
    renderAddLesson();
    await userEvent.type(getTitleInput(), "T");

    const input = getFileInput();
    fireEvent.change(input, { target: { files: [] } });
    expect(screen.queryByText(bannerRx)).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Remove file/i })
    ).not.toBeInTheDocument();
  });

  it("with a valid file present, missing title still blocks save and keeps the chip", async () => {
    renderAddLesson();

    // Need a title to pick the file, then clear it before save
    await userEvent.type(getTitleInput(), "Temp");
    await userEvent.upload(getFileInput(), mkFile("ok.pdf", "application/pdf"));
    await screen.findByText("ok.pdf");

    // Clear title → save blocked
    const titleInput = getTitleInput();
    await userEvent.clear(titleInput);
    await userEvent.click(getSaveBtn());
    expect(
      await screen.findByText(/Lesson title is required/i)
    ).toBeInTheDocument();
    expect(screen.getByText("ok.pdf")).toBeInTheDocument();
  });

  it("with a valid file present, title clash shows banner and keeps the chip", async () => {
    renderAddLesson({ existingTitles: ["Intro Briefing"] });

    await userEvent.type(getTitleInput(), "Intro briefing");
    await userEvent.upload(
      getFileInput(),
      mkFile("slides.pdf", "application/pdf")
    );
    await screen.findByText("slides.pdf");

    await userEvent.click(getSaveBtn());
    expect(
      await screen.findByText(/A lesson with this title already exists/i)
    ).toBeInTheDocument();
    expect(screen.getByText("slides.pdf")).toBeInTheDocument();
  });

  /**
   * extOk === true but mimeOk === false via file input (.pdf + text/plain).
   * Expect: banner shown, file cleared, no chip.
   */
  it("rejects file when extension is allowed but MIME is disallowed (input path)", async () => {
    renderAddLesson();
    await userEvent.type(getTitleInput(), "T");

    await userEvent.upload(
      getFileInput(),
      mkFile("looks-like-a-pdf.pdf", "text/plain")
    );
    expect(await screen.findByText(bannerRx)).toBeInTheDocument();
    expect(
      screen.queryByText(/looks-like-a-pdf\.pdf/i)
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Remove file/i })
    ).not.toBeInTheDocument();
  });

  /**
   * extOk === true but mimeOk === false via drag & drop (.mp4 + application/octet-stream).
   * Expect: banner shown, file cleared, no chip.
   */
  it("rejects file when extension is allowed but MIME is disallowed (drag & drop path)", async () => {
    renderAddLesson();
    await userEvent.type(getTitleInput(), "T");

    const area = getUploadArea();
    fireEvent.dragOver(area, { preventDefault: () => {} });
    fireEvent.drop(area, {
      dataTransfer: {
        files: [mkFile("video.mp4", "application/octet-stream")],
      },
    });
    expect(await screen.findByText(bannerRx)).toBeInTheDocument();
    expect(screen.queryByText(/video\.mp4/i)).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Remove file/i })
    ).not.toBeInTheDocument();
  });

  /* ------------------------------ Precedence tests ------------------------------ */

  it("when title is missing AND an invalid file was attempted, final banner prefers the title-required message", async () => {
    renderAddLesson();

    // Title must exist to attempt an invalid file, then clear it
    await userEvent.type(getTitleInput(), "T");
    await userEvent.upload(
      getFileInput(),
      mkFile("bad.exe", "application/octet-stream")
    );
    expect(await screen.findByText(bannerRx)).toBeInTheDocument();

    // Clear title and try saving
    await userEvent.clear(getTitleInput());
    await userEvent.click(getSaveBtn());
    expect(
      await screen.findByText(/Lesson title is required/i)
    ).toBeInTheDocument();
  });

  it("when title clashes AND an invalid file was attempted, clash banner is shown", async () => {
    renderAddLesson({ existingTitles: ["Intro"] });

    await userEvent.type(getTitleInput(), "  intro  ");
    await userEvent.upload(getFileInput(), mkFile("bad.xyz", "text/plain"));
    await userEvent.click(getSaveBtn());
    expect(
      await screen.findByText(/A lesson with this title already exists/i)
    ).toBeInTheDocument();
  });

  /* --------------------------- class toggle branches --------------------------- */

  it("marks the title input with .is-invalid on error then removes it after typing", async () => {
    renderAddLesson();

    await userEvent.click(getSaveBtn());
    const titleInput = getTitleInput();
    expect(titleInput.className).toMatch(/\bis-invalid\b/);

    await userEvent.type(titleInput, "Valid");
    await waitFor(() => {
      expect(titleInput.className).not.toMatch(/\bis-invalid\b/);
    });
  });

  it("marks the upload area with .is-invalid for file errors and removes it after a valid file", async () => {
    renderAddLesson();
    await userEvent.type(getTitleInput(), "T");

    await userEvent.upload(
      getFileInput(),
      mkFile("oops.exe", "application/octet-stream")
    );
    const upload = getUploadArea();
    expect(upload.className).toMatch(/\bis-invalid\b/);
    expect(await screen.findByText(bannerRx)).toBeInTheDocument();

    await userEvent.upload(getFileInput(), mkFile("ok.pdf", "application/pdf"));
    await screen.findByText("ok.pdf");

    await waitFor(() => {
      expect(upload.className).not.toMatch(/\bis-invalid\b/);
      expect(screen.queryByText(bannerRx)).not.toBeInTheDocument();
    });
  });

  it("typing in the title also clears a prior *file* banner (onChange branch that clears banner)", async () => {
    renderAddLesson();

    // Need an initial title to enable invalid upload, then type more to clear banner
    await userEvent.type(getTitleInput(), "A");
    await userEvent.upload(
      getFileInput(),
      mkFile("bad.exe", "application/octet-stream")
    );
    expect(await screen.findByText(bannerRx)).toBeInTheDocument();

    await userEvent.type(getTitleInput(), "dded text");
    await waitFor(() => {
      expect(screen.queryByText(bannerRx)).not.toBeInTheDocument();
    });
  });

  /* ------------------------------ Slide conversion ------------------------------ */

  it("shows slide-conversion note for .ppt/.pptx and passes _willConvertSlides=true", async () => {
    const { onAddDraft } = renderAddLesson();

    await userEvent.type(getTitleInput(), "Slides Lesson");
    await userEvent.upload(
      getFileInput(),
      mkFile(
        "deck.pptx",
        "application/vnd.openxmlformats-officedocument.presentationml.presentation"
      )
    );

    // Chip note rendered
    expect(
      await screen.findByText(/will be converted to slide images on Save/i)
    ).toBeInTheDocument();

    await userEvent.click(getSaveBtn());
    expect(onAddDraft).toHaveBeenCalledWith({
      title: "Slides Lesson",
      file: expect.objectContaining({ name: "deck.pptx" }),
      _willConvertSlides: true,
    });
  });

  /* -------------------------------- Save flow -------------------------------- */

  it("saves with trimmed title and selected PDF file; calls onAddDraft (with _willConvertSlides=false) then onClose", async () => {
    const { onAddDraft, onClose } = renderAddLesson();

    await userEvent.type(getTitleInput(), "   New  Lesson   ");
    await userEvent.upload(
      getFileInput(),
      mkFile("lesson.pdf", "application/pdf")
    );
    await userEvent.click(getSaveBtn());

    expect(onAddDraft).toHaveBeenCalledWith({
      title: "New  Lesson",
      file: expect.objectContaining({ name: "lesson.pdf" }),
      _willConvertSlides: false,
    });
    expect(onClose).toHaveBeenCalled();
  });

  it("saves without a file (file is optional) and sets _willConvertSlides=false", async () => {
    const { onAddDraft } = renderAddLesson();

    await userEvent.type(getTitleInput(), "No File Case");
    await userEvent.click(getSaveBtn());

    expect(onAddDraft).toHaveBeenCalledWith({
      title: "No File Case",
      file: null,
      _willConvertSlides: false,
    });
  });

  it("re-enables Save after the brief busy toggle (behavioral check)", async () => {
    const { onAddDraft } = renderAddLesson();

    await userEvent.type(getTitleInput(), "Quick");
    await userEvent.click(getSaveBtn());

    await waitFor(() =>
      expect(screen.getByRole("button", { name: /save/i })).toBeEnabled()
    );
    expect(onAddDraft).toHaveBeenCalledWith({
      title: "Quick",
      file: null,
      _willConvertSlides: false,
    });
  });

  /* ------------------------------- File chip UX ------------------------------- */

  it("removes the selected file chip when clicking the X", async () => {
    renderAddLesson();
    await userEvent.type(getTitleInput(), "T");

    await userEvent.upload(
      getFileInput(),
      mkFile("keepme.pdf", "application/pdf")
    );
    await screen.findByText("keepme.pdf");

    await userEvent.click(screen.getByRole("button", { name: /Remove file/i }));
    await waitFor(() =>
      expect(screen.queryByText("keepme.pdf")).not.toBeInTheDocument()
    );
  });

  /* ------------------------------- Modal mechanics ------------------------------- */

  it("clicking backdrop calls onClose; clicking inside modal does not", async () => {
    const { onClose } = renderAddLesson();

    await userEvent.click(screen.getByText(/Lesson Title/i)); // inside
    expect(onClose).not.toHaveBeenCalled();

    const backdrop = document.querySelector(".amodal-backdrop");
    if (!backdrop) throw new Error("Backdrop not found");
    await userEvent.click(backdrop);
    expect(onClose).toHaveBeenCalled();
  });

  it("close and cancel buttons call onClose (use unmount between renders to avoid duplicates)", async () => {
    // render: test close (×) button
    const first = renderAddLesson();
    await userEvent.click(getCloseBtn());
    expect(first.onClose).toHaveBeenCalledTimes(1);
    first.unmount(); // remove first modal to avoid duplicate buttons

    // render: test Cancel button, scoped to this container only
    const second = renderAddLesson();
    const cancelBtn = within(second.container).getByRole("button", {
      name: /cancel/i,
    });
    await userEvent.click(cancelBtn);
    expect(second.onClose).toHaveBeenCalledTimes(1);
  });

  it("rejects files over the 1GB limit with a clear banner", async () => {
    renderAddLesson();
    await userEvent.type(getTitleInput(), "Huge Upload");

    const big = mkFile("huge.mp4", "video/mp4");
    // Spoof size just over 1GB
    Object.defineProperty(big, "size", { value: 1024 * 1024 * 1024 + 1 });
    await userEvent.upload(getFileInput(), big);

    expect(
      await screen.findByText(/File exceeds 1GB limit\./i)
    ).toBeInTheDocument();
    expect(screen.queryByText(/huge\.mp4/i)).not.toBeInTheDocument();
  });

  it("while saving (busy), shows 'Saving…', disables controls, ignores backdrop; then resolves and closes", async () => {
    // Create a deferred promise for onAddDraft to hold busy=true
    let resolveSave;
    const onAddDraft = jest.fn(
      () =>
        new Promise((res) => {
          resolveSave = res;
        })
    );
    const { onClose } = renderAddLesson({ onAddDraft });

    await userEvent.type(getTitleInput(), "Busy State");
    await userEvent.click(getSaveBtn());

    // Save button shows 'Saving…' and is disabled
    expect(screen.getByRole("button", { name: /saving…/i })).toBeDisabled();

    // Close (×) should be disabled while busy
    expect(getCloseBtn()).toBeDisabled();

    // Backdrop click should be ignored while busy
    const backdrop = document.querySelector(".amodal-backdrop");
    await userEvent.click(backdrop);
    expect(onClose).not.toHaveBeenCalled();

    // Finish the save → modal should close
    resolveSave();
    await waitFor(() => expect(onClose).toHaveBeenCalled());
  });

  it("when onAddDraft throws, shows the error banner, re-enables Save, and does not close", async () => {
    const err = new Error("Failed to save lesson.");
    const onAddDraft = jest.fn(() => Promise.reject(err));
    const { onClose } = renderAddLesson({ onAddDraft });

    await userEvent.type(getTitleInput(), "Error Path");
    await userEvent.click(getSaveBtn());

    // Error banner from catch block
    expect(
      await screen.findByText(/Failed to save lesson\./i)
    ).toBeInTheDocument();

    // Save re-enabled; modal remains open
    expect(screen.getByRole("button", { name: /save/i })).toBeEnabled();
    expect(onClose).not.toHaveBeenCalled();
  });

  /* ---------------------------- Tiny extra edges for 100% lines ---------------------------- */

  it("uses default existingTitles=[] when prop is undefined (no clash path covered)", async () => {
    const { onAddDraft } = renderAddLesson({
      existingTitles: undefined,
      onAddDraft: jest.fn(),
    });

    await userEvent.type(getTitleInput(), "Unique Lesson Title");
    await userEvent.click(getSaveBtn());

    expect(onAddDraft).toHaveBeenCalledTimes(1);
    expect(onAddDraft.mock.calls[0][0]).toMatchObject({
      title: "Unique Lesson Title",
    });
  });

  it("whitespace-only title trims to empty and blocks save (required banner shown)", async () => {
    renderAddLesson();
    await userEvent.type(getTitleInput(), "     \t   ");
    await userEvent.click(getSaveBtn());
    expect(
      await screen.findByText(/Lesson title is required/i)
    ).toBeInTheDocument();
  });
});
it("re-validates file at save time and sets file error + banner (size becomes >1GB)", async () => {
  const { onAddDraft } = renderAddLesson({ existingTitles: [] });

  // Valid, unique title so 'b' starts empty (ensures the 'if (!b)' line runs)
  await userEvent.type(getTitleInput(), "Save-Time Size Check");

  // Pick a valid file (passes at pick-time)
  const f = mkFile("ok.pdf", "application/pdf");
  await userEvent.upload(getFileInput(), f);
  await screen.findByText("ok.pdf");

  // AFTER selection, spoof file size to > 1GB so validate() fails at save-time
  Object.defineProperty(f, "size", { value: 1024 * 1024 * 1024 + 1 });

  // Click Save ⇒ validate() should set e.file and banner (lines 112–113)
  await userEvent.click(getSaveBtn());

  // Save should be blocked (no onAddDraft), banner shown, chip remains
  expect(
    await screen.findByText(/File exceeds 1GB limit\./i)
  ).toBeInTheDocument();
  expect(onAddDraft).not.toHaveBeenCalled();
  expect(screen.getByText("ok.pdf")).toBeInTheDocument(); // file not cleared by validate()
});
