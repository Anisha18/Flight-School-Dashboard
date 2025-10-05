/**
 * @file addLesson.test.js
 * @summary UI tests for AddLesson modal (draft-only flow).
 *
 * Coverage focus (no component changes):
 *  1) Visibility & lifecycle
 *  2) Validation & banners (required + title clash)
 *  3) File validation (allowed extensions & MIME; empty MIME via input)
 *  4) Drag & drop and input selection paths (invalid → valid transitions)
 *  5) Save flow (with/without file), including quick busy toggle
 *  6) File-chip removal and modal mechanics (backdrop + close/cancel)
 *  7) EXTRA branch hits:
 *     - onDrop early return (no files)
 *     - onPick early return (no files)
 *     - Valid file + missing title (file branch executed)
 *     - Valid file + title clash (file branch executed)
 *     - extOk=true & mimeOk=false (input + DnD)
 *     - Banner/class toggles (is-invalid on inputs & upload box) and
 *       clearing a *file* banner by typing in the title input
 */

import React from "react";
import { render, screen, waitFor, fireEvent, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import AddLesson from "../components/addLesson";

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

const getSaveBtn = () =>
  screen.getByRole("button", { name: /save/i });

const getCloseBtn = () =>
  screen.getByRole("button", { name: /close/i });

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

const bannerRx = /Only \.mp4, \.pdf, \.pptx files are allowed/i;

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
    expect(await screen.findByText(/Lesson title is required/i)).toBeInTheDocument();

    // Type and attach a file
    await userEvent.type(getTitleInput(), "Temp");
    await userEvent.upload(getFileInput(), mkFile("lecture.pdf", "application/pdf"));
    expect(await screen.findByText("lecture.pdf")).toBeInTheDocument();

    // Close then reopen
    rerender(<AddLesson visible={false} existingTitles={[]} onClose={jest.fn()} onAddDraft={jest.fn()} />);
    rerender(<AddLesson visible={true}  existingTitles={[]} onClose={jest.fn()} onAddDraft={jest.fn()} />);

    // All prior state cleared
    await screen.findByText(/Add Lesson/i);
    expect(screen.queryByText(/Lesson title is required/i)).not.toBeInTheDocument();
    expect(screen.queryByText("lecture.pdf")).not.toBeInTheDocument();
    expect(getTitleInput()).toHaveValue("");
  });

  /* ----------------------------- Validation & banners ---------------------------- */

  it("shows banner when title is missing", async () => {
    renderAddLesson();
    await userEvent.click(getSaveBtn());
    expect(await screen.findByText(/Lesson title is required/i)).toBeInTheDocument();
  });

  it("shows title clash banner when title already exists (case/space-insensitive)", async () => {
    renderAddLesson({ existingTitles: ["  medium level turns  ", "Intro"] });
    await userEvent.type(getTitleInput(), "Medium Level Turns");
    await userEvent.click(getSaveBtn());
    expect(await screen.findByText(/A lesson with this title already exists/i)).toBeInTheDocument();
  });

  it("clears inline title error and banner as the user types", async () => {
    renderAddLesson();
    await userEvent.click(getSaveBtn());
    expect(await screen.findByText(/Lesson title is required/i)).toBeInTheDocument();

    await userEvent.type(getTitleInput(), "N");
    await waitFor(() => {
      expect(screen.queryByText(/Lesson title is required/i)).not.toBeInTheDocument();
      expect(screen.queryByText(/A lesson with this title already exists/i)).not.toBeInTheDocument();
    });
  });

  /* -------------------------- File validation & transitions -------------------------- */

  it("rejects invalid files (extension or MIME) and shows banner; no chip rendered", async () => {
    renderAddLesson();
    await userEvent.upload(getFileInput(), mkFile("malware.exe", "application/octet-stream"));
    expect(await screen.findByText(bannerRx)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Remove file/i })).not.toBeInTheDocument();

    const area = getUploadArea();
    fireEvent.dragOver(area, { preventDefault: () => {} });
    fireEvent.drop(area, { dataTransfer: { files: [mkFile("weird.xyz", "text/plain")] } });
    expect(screen.getByText(bannerRx)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Remove file/i })).not.toBeInTheDocument();
  });

  it("accepts allowed files picked via file input (MIME or empty MIME)", async () => {
    renderAddLesson();

    await userEvent.upload(getFileInput(), mkFile("briefing.pdf", "application/pdf"));
    expect(await screen.findByText("briefing.pdf")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: /Remove file/i }));
    await userEvent.upload(getFileInput(), mkFile("camera.mp4", "")); // empty MIME allowed
    expect(await screen.findByText("camera.mp4")).toBeInTheDocument();
  });

  it("accepts allowed files via drag & drop", async () => {
    renderAddLesson();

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
   * After an invalid selection (which clears the file), providing a valid title
   * should allow saving with file=null.
   */
  it("after an invalid file selection (cleared), Save with a valid title proceeds with file=null", async () => {
    const { onAddDraft } = renderAddLesson();

    await userEvent.upload(getFileInput(), mkFile("oops.exe", "application/octet-stream"));
    expect(await screen.findByText(bannerRx)).toBeInTheDocument();

    await userEvent.type(getTitleInput(), "Solid Title");
    await userEvent.click(getSaveBtn());

    expect(onAddDraft).toHaveBeenCalledWith({
      title: "Solid Title",
      file: null,
    });
  });

  it("clears file error + banner when switching from invalid to valid via <input>", async () => {
    renderAddLesson();
    await userEvent.upload(getFileInput(), mkFile("bad.exe", "application/octet-stream"));
    expect(await screen.findByText(bannerRx)).toBeInTheDocument();

    await userEvent.upload(getFileInput(), mkFile("briefing.pdf", "application/pdf"));
    await screen.findByText("briefing.pdf");
    await waitFor(() => {
      expect(screen.queryByText(bannerRx)).not.toBeInTheDocument();
    });
  });

  it("clears file error + banner when switching from invalid to valid via drag & drop", async () => {
    renderAddLesson();
    await userEvent.upload(getFileInput(), mkFile("virus.exe", "application/octet-stream"));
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
    const area = getUploadArea();
    fireEvent.dragOver(area, { preventDefault: () => {} });
    fireEvent.drop(area, { dataTransfer: { files: [] } });
    expect(screen.queryByText(bannerRx)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Remove file/i })).not.toBeInTheDocument();
  });

  it("ignores file input change when no file selected (onPick early return)", async () => {
    renderAddLesson();
    const input = getFileInput();
    fireEvent.change(input, { target: { files: [] } });
    expect(screen.queryByText(bannerRx)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Remove file/i })).not.toBeInTheDocument();
  });

  it("with a valid file present, missing title still blocks save and keeps the chip", async () => {
    renderAddLesson();
    await userEvent.upload(getFileInput(), mkFile("ok.pdf", "application/pdf"));
    await screen.findByText("ok.pdf");
    await userEvent.click(getSaveBtn());
    expect(await screen.findByText(/Lesson title is required/i)).toBeInTheDocument();
    expect(screen.getByText("ok.pdf")).toBeInTheDocument();
  });

  it("with a valid file present, title clash shows banner and keeps the chip", async () => {
    renderAddLesson({ existingTitles: ["Intro Briefing"] });
    await userEvent.upload(getFileInput(), mkFile("slides.pdf", "application/pdf"));
    await screen.findByText("slides.pdf");
    await userEvent.type(getTitleInput(), "  intro briefing  ");
    await userEvent.click(getSaveBtn());
    expect(await screen.findByText(/A lesson with this title already exists/i)).toBeInTheDocument();
    expect(screen.getByText("slides.pdf")).toBeInTheDocument();
  });

  /**
   * extOk === true but mimeOk === false via file input (.pdf + text/plain).
   * Expect: banner shown, file cleared, no chip.
   */
  it("rejects file when extension is allowed but MIME is disallowed (input path)", async () => {
    renderAddLesson();
    await userEvent.upload(getFileInput(), mkFile("looks-like-a-pdf.pdf", "text/plain"));
    expect(await screen.findByText(bannerRx)).toBeInTheDocument();
    expect(screen.queryByText(/looks-like-a-pdf\.pdf/i)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Remove file/i })).not.toBeInTheDocument();
  });

  /**
   * extOk === true but mimeOk === false via drag & drop (.mp4 + application/octet-stream).
   * Expect: banner shown, file cleared, no chip.
   */
  it("rejects file when extension is allowed but MIME is disallowed (drag & drop path)", async () => {
    renderAddLesson();
    const area = getUploadArea();
    fireEvent.dragOver(area, { preventDefault: () => {} });
    fireEvent.drop(area, { dataTransfer: { files: [mkFile("video.mp4", "application/octet-stream")] } });
    expect(await screen.findByText(bannerRx)).toBeInTheDocument();
    expect(screen.queryByText(/video\.mp4/i)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Remove file/i })).not.toBeInTheDocument();
  });

  /* ------------------------------ Precedence tests ------------------------------ */

  it("when title is missing AND file is invalid, banner prefers the title-required message", async () => {
    renderAddLesson();

    await userEvent.upload(getFileInput(), mkFile("bad.exe", "application/octet-stream"));
    await screen.findByText(bannerRx);

    await userEvent.click(getSaveBtn());
    expect(await screen.findByText(/Lesson title is required/i)).toBeInTheDocument();
  });

  it("when title clashes AND file is invalid, banner prefers the clash message", async () => {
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

    await userEvent.upload(getFileInput(), mkFile("oops.exe", "application/octet-stream"));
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

    await userEvent.upload(getFileInput(), mkFile("bad.exe", "application/octet-stream"));
    expect(await screen.findByText(bannerRx)).toBeInTheDocument();

    await userEvent.type(getTitleInput(), "Some title");
    await waitFor(() => {
      expect(screen.queryByText(bannerRx)).not.toBeInTheDocument();
    });
  });

  /* -------------------------------- Save flow -------------------------------- */

  it("saves with trimmed title and selected file; calls onAddDraft then onClose", async () => {
    const { onAddDraft, onClose } = renderAddLesson();

    await userEvent.type(getTitleInput(), "   New  Lesson   ");
    await userEvent.upload(getFileInput(), mkFile("lesson.pdf", "application/pdf"));
    await userEvent.click(getSaveBtn());

    expect(onAddDraft).toHaveBeenCalledWith({
      title: "New  Lesson",
      file: expect.objectContaining({ name: "lesson.pdf" }),
    });
    expect(onClose).toHaveBeenCalled();
  });

  it("saves without a file (file is optional)", async () => {
    const { onAddDraft } = renderAddLesson();

    await userEvent.type(getTitleInput(), "No File Case");
    await userEvent.click(getSaveBtn());

    expect(onAddDraft).toHaveBeenCalledWith({
      title: "No File Case",
      file: null,
    });
  });

  it("re-enables Save after the brief busy toggle (behavioral check)", async () => {
    const { onAddDraft } = renderAddLesson();

    await userEvent.type(getTitleInput(), "Quick");
    await userEvent.click(getSaveBtn());

    await waitFor(() =>
      expect(screen.getByRole("button", { name: /save/i })).toBeEnabled()
    );
    expect(onAddDraft).toHaveBeenCalledWith({ title: "Quick", file: null });
  });

  /* ------------------------------- File chip UX ------------------------------- */

  it("removes the selected file chip when clicking the X", async () => {
    renderAddLesson();

    await userEvent.upload(getFileInput(), mkFile("keepme.pdf", "application/pdf"));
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
    const cancelBtn = within(second.container).getByRole("button", { name: /cancel/i });
    await userEvent.click(cancelBtn);
    expect(second.onClose).toHaveBeenCalledTimes(1);
  });
});
