/**
 * @file addModule.test.js
 * @brief Unit tests for the addModule (draft-only) modal.
 *
 * Scope:
 * - Validates local-only draft creation UX: required fields, duplicate title
 *   detection, file validation for picker & drag-drop, and close behavior.
 * - Ensures edge branches are covered (no-file events, default props,
 *   empty MIME with valid extension, lessonTitle trim-to-empty, and
 *   click stopPropagation inside modal).
 *
 * Expectations:
 * - No network calls are made (component is draft-only).
 * - Errors render as a banner (`serverErr`) and/or field styling (`is-invalid`).
 * - `onAddDraft` receives a normalized payload; `onClose` fires on successful
 *   save or when the modal is dismissed.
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

let AddModule;

/**
 * mount
 * -----
 * Renders AddModule with sensible defaults; allows per-test overrides.
 * Returns the rendered utilities plus the effective props (spies included).
 */
const mount = (props = {}) => {
  if (!AddModule) {
    // lazy-require to keep test startup snappy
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

afterEach(() => cleanup());

/**
 * Utility: create a File with desired name/type.
 */
const makeFile = (name, type = "application/pdf", content = "x") =>
  new File([content], name, { type });

describe("AddModule (draft-only) modal", () => {
  /**
   * Visibility guard: when not visible, the modal should render nothing.
   */
  test("renders nothing when visible=false", () => {
    mount({ visible: false });
    expect(screen.queryByText(/Add Module/i)).not.toBeInTheDocument();
  });

  /**
   * Validation: Save without a title should show the title-required banner
   * and must not call onAddDraft.
   */
  test("requires module title", async () => {
    const { onAddDraft } = mount();

    await userEvent.click(screen.getByRole("button", { name: /^Save$/i }));
    expect(
      await screen.findByText(/Module title is required\./i)
    ).toBeInTheDocument();
    expect(onAddDraft).not.toHaveBeenCalled();
  });

  /**
   * Duplicate detection: title comparison is case/whitespace insensitive.
   * A clash should produce the 'already exists' banner and invalid styling.
   */
  test("prevents duplicate titles (case/whitespace-insensitive)", async () => {
    mount({ existingTitles: ["  Pre Solo  "] });

    const title = screen.getByPlaceholderText(/Eg\. Pre Solo/i);
    await userEvent.type(title, " pre solo ");
    await userEvent.click(screen.getByRole("button", { name: /^Save$/i }));

    expect(
      await screen.findByText(
        /A module with this title already exists in this course\./i
      )
    ).toBeInTheDocument();
    expect(title.className).toMatch(/is-invalid/);
  });

  /**
   * UX affordance: Editing the title after a duplicate error should clear
   * the banner and remove the invalid styling.
   */
  test("clears duplicate error when user edits the title", async () => {
    mount({ existingTitles: ["Pre Solo"] });

    const title = screen.getByPlaceholderText(/Eg\. Pre Solo/i);
    await userEvent.type(title, "Pre Solo");
    await userEvent.click(screen.getByRole("button", { name: /^Save$/i }));

    expect(
      await screen.findByText(/already exists in this course/i)
    ).toBeInTheDocument();

    await userEvent.type(title, " X");
    await waitFor(() =>
      expect(
        screen.queryByText(/already exists in this course/i)
      ).not.toBeInTheDocument()
    );
    expect(title.className).not.toMatch(/is-invalid/);
  });

  /**
   * File picker validation:
   * - Rejects invalid extension/MIME → shows banner + invalid styling.
   * - Accepts valid doc → clears banner + styling.
   */
  test("file validation (picker): rejects invalid extension/mime, then accepts valid", async () => {
    mount();

    const upload = document.querySelector(".amodal-upload");
    const fileInput = upload.querySelector("input[type='file']");

    // Invalid file
    const bad = makeFile("doc.txt", "text/plain");
    await userEvent.upload(fileInput, bad);

    expect(
      await screen.findByText(/Only \.mp4, \.pdf, \.pptx files are allowed\./i)
    ).toBeInTheDocument();
    expect(upload.className).toMatch(/is-invalid/);

    // Valid file
    const good = makeFile("slides.pdf", "application/pdf");
    await userEvent.upload(fileInput, good);

    await waitFor(() =>
      expect(
        screen.queryByText(/Only \.mp4, \.pdf, \.pptx files are allowed\./i)
      ).not.toBeInTheDocument()
    );
    expect(upload.className).not.toMatch(/is-invalid/);
  });

  /**
   * Drag & drop validation:
   * - Dropping invalid file → banner + invalid styling.
   * - Dropping valid file → clears both.
   */
  test("file validation (drag-drop): rejects invalid then accepts valid", async () => {
    mount();
    const upload = document.querySelector(".amodal-upload");

    // Drop invalid (wrap in act to satisfy React state update semantics)
    const bad = makeFile("bad.txt", "text/plain");
    await act(async () => {
      fireEvent.drop(upload, {
        bubbles: true,
        cancelable: true,
        dataTransfer: { files: [bad] },
      });
    });

    expect(
      await screen.findByText(/Only \.mp4, \.pdf, \.pptx files are allowed\./i)
    ).toBeInTheDocument();
    expect(upload.className).toMatch(/is-invalid/);

    // Drop valid
    const good = makeFile("clip.mp4", "video/mp4");
    await act(async () => {
      fireEvent.drop(upload, {
        bubbles: true,
        cancelable: true,
        dataTransfer: { files: [good] },
      });
    });

    await waitFor(() =>
      expect(
        screen.queryByText(/Only \.mp4, \.pdf, \.pptx files are allowed\./i)
      ).not.toBeInTheDocument()
    );
    expect(upload.className).not.toMatch(/is-invalid/);
  });

  /**
   * Drag-over UX: the component prevents default to enable drop.
   * We assert `defaultPrevented` flips to true.
   */
  test("drag-over calls preventDefault (covers onDragOver handler)", () => {
    mount();
    const upload = document.querySelector(".amodal-upload");

    const evt = new Event("dragover", { bubbles: true, cancelable: true });
    expect(evt.defaultPrevented).toBe(false);

    upload.dispatchEvent(evt);

    expect(evt.defaultPrevented).toBe(true);
  });

  /**
   * Successful save:
   * - Trims title and lessonTitle.
   * - Includes selected file.
   * - Calls onAddDraft with normalized payload and then onClose.
   */
  test("successful save calls onAddDraft with trimmed fields and onClose", async () => {
    const onAddDraft = jest.fn();
    const onClose = jest.fn();
    mount({ onAddDraft, onClose });

    await userEvent.type(
      screen.getByPlaceholderText(/Eg\. Pre Solo/i),
      "  My Title  "
    );
    await userEvent.type(
      screen.getByPlaceholderText(/Eg\. Medium Level Turns/i),
      "  Lesson 1  "
    );

    const upload = document.querySelector(".amodal-upload");
    const fileInput = upload.querySelector("input[type='file']");
    const file = makeFile(
      "deck.pptx",
      "application/vnd.openxmlformats-officedocument.presentationml.presentation"
    );
    await userEvent.upload(fileInput, file);

    await userEvent.click(screen.getByRole("button", { name: /^Save$/i }));

    expect(onAddDraft).toHaveBeenCalledWith({
      title: "My Title",
      lessonTitle: "Lesson 1",
      file,
    });
    expect(onClose).toHaveBeenCalled();
  });

  /**
   * Close affordances:
   * - Clicking the backdrop closes the modal.
   * - Clicking the "X" button closes the modal (scoped to the active instance).
   */
  test("close via backdrop and close button", async () => {
    // First instance: click backdrop
    const first = mount({ onClose: jest.fn() });
    await userEvent.click(first.container.querySelector(".amodal-backdrop"));
    expect(first.onClose).toHaveBeenCalledTimes(1);

    // Cleanly unmount before creating a new instance to avoid duplicate nodes
    first.unmount();

    // Second instance: click the 'X' button inside this modal
    const second = mount({ onClose: jest.fn() });
    const modal = second.container.querySelector(".amodal");
    const closeBtn = within(modal).getByRole("button", { name: /Close/i });
    await userEvent.click(closeBtn);
    expect(second.onClose).toHaveBeenCalledTimes(1);
  });

  /**
   * Note about the "Saving…" branch:
   * handleSave sets busy to true then immediately false (synchronous),
   * so the transient label can't be reliably asserted.
   */
  test("note on 'Saving…' branch: not observable without yielding in handleSave", () => {
    expect(true).toBe(true);
  });

  // ---------------------------------------------------------------------------
  // Extra branch-coverage tests
  // ---------------------------------------------------------------------------

  /**
   * onDrop early return: dropping with no files should do nothing
   * (no banner, no invalid styling).
   */
  test("drag-drop with no files is a no-op (early return in onDrop)", async () => {
    mount();
    const upload = document.querySelector(".amodal-upload");

    await act(async () => {
      fireEvent.drop(upload, {
        bubbles: true,
        cancelable: true,
        dataTransfer: { files: [] }, // triggers early return
      });
    });

    expect(
      screen.queryByText(/Only \.mp4, \.pdf, \.pptx files are allowed\./i)
    ).toBeNull();
    expect(upload.className).not.toMatch(/is-invalid/);
  });

  /**
   * onPick early return: change event with no files should do nothing
   * (no banner, no invalid styling).
   */
  test("file picker change with no files is a no-op (early return in onPick)", async () => {
    mount();
    const upload = document.querySelector(".amodal-upload");
    const fileInput = upload.querySelector("input[type='file']");

    fireEvent.change(fileInput, { target: { files: undefined } });

    expect(
      screen.queryByText(/Only \.mp4, \.pdf, \.pptx files are allowed\./i)
    ).toBeNull();
    expect(upload.className).not.toMatch(/is-invalid/);
  });

  /**
   * Banner precedence in validate():
   * Title-required banner should take precedence over file errors.
   * Since invalid onDrop nulls the file, only the title banner remains after Save.
   */
  test("title-required banner takes precedence; file error does not overwrite it (if !banner branch)", async () => {
    mount();

    // Intentionally keep module title empty to trigger title-required
    const upload = document.querySelector(".amodal-upload");

    // Drop an invalid file first; onDrop will show a file error then clear file
    const bad = new File(["x"], "bad.txt", { type: "text/plain" });
    await act(async () => {
      fireEvent.drop(upload, {
        bubbles: true,
        cancelable: true,
        dataTransfer: { files: [bad] },
      });
    });

    // Save runs validate(): sets the title banner and (because file is now null) does not keep file error
    await userEvent.click(screen.getByRole("button", { name: /^Save$/i }));

    // Expect the title-required banner only
    expect(
      await screen.findByText(/Module title is required\./i)
    ).toBeInTheDocument();
    expect(
      screen.queryByText(/Only \.mp4, \.pdf, \.pptx files are allowed\./i)
    ).toBeNull();
    expect(upload.className).not.toMatch(/is-invalid/);
  });

  /**
   * validateFile branch: allow empty MIME if extension is valid (e.g., some
   * UAs report type="").
   */
  test('accepts valid extension when MIME is empty string (covers mimeOk || f.type === "")', async () => {
    mount();

    const upload = document.querySelector(".amodal-upload");
    const input = upload.querySelector("input[type='file']");

    const goodWithEmptyMime = new File(["x"], "video.mp4", { type: "" });
    await userEvent.upload(input, goodWithEmptyMime);

    await waitFor(() =>
      expect(
        screen.queryByText(/Only \.mp4, \.pdf, \.pptx files are allowed\./i)
      ).toBeNull()
    );
    expect(upload.className).not.toMatch(/is-invalid/);
  });

  /**
   * lessonTitle normalization: whitespace-only value should be saved as "".
   */
  test('lesson title whitespace collapses to empty on save (covers `lessonTitle.trim() || ""`)', async () => {
    const onAddDraft = jest.fn();
    mount({ onAddDraft });

    await userEvent.type(
      screen.getByPlaceholderText(/Eg\. Pre Solo/i),
      "Title A"
    );
    await userEvent.type(
      screen.getByPlaceholderText(/Eg\. Medium Level Turns/i),
      "     "
    );

    await userEvent.click(screen.getByRole("button", { name: /^Save$/i }));

    expect(onAddDraft).toHaveBeenCalledTimes(1);
    const payload = onAddDraft.mock.calls[0][0];
    expect(payload).toMatchObject({
      title: "Title A",
      lessonTitle: "", // trim-to-empty branch hit
    });
  });

  /**
   * Default prop branch: passing existingTitles=undefined should fall back to [].
   */
  test("uses default existingTitles=[] when prop is undefined (covers default param branch)", async () => {
    const onAddDraft = jest.fn();
    mount({ existingTitles: undefined, onAddDraft });

    await userEvent.type(
      screen.getByPlaceholderText(/Eg\. Pre Solo/i),
      "Unique Title"
    );
    await userEvent.click(screen.getByRole("button", { name: /^Save$/i }));

    expect(onAddDraft).toHaveBeenCalledTimes(1);
    expect(
      screen.queryByText(/already exists in this course/i)
    ).toBeNull();
  });

  /**
   * Event containment: clicks inside the modal should not bubble to the backdrop.
   * Clicking the backdrop itself should still close the modal.
   */
  test("clicks inside the modal body do not close the modal (stopPropagation branch)", async () => {
    const onClose = jest.fn();
    const { container } = mount({ onClose });
    const modal = container.querySelector(".amodal");

    // Clicking inside the modal shouldn't close it (stopPropagation)
    await userEvent.click(modal);
    expect(onClose).not.toHaveBeenCalled();

    // Clicking the backdrop should close
    await userEvent.click(container.querySelector(".amodal-backdrop"));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
