/**
 * @file uploadFileModal.test.js
 * @brief Tests for UploadFileModal: visibility, validation (ext/MIME/size),
 *        busy/error branches, backdrop/close behavior, and slide flag wiring.
 */

import React from "react";
import {
  render,
  screen,
  waitFor,
  fireEvent,
  within,
  act,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import UploadFileModal from "../components/uploadFileModal";

// Helper to create a File object with given name, type, and content

const mkFile = (name, type = "", content = "x") =>
  new File([content], name, { type });

const renderModal = (props = {}) => {
  const {
    visible = true,
    lessonTitle = "Medium Level Turns",
    onClose = jest.fn(),
    onUpload = jest.fn(),
  } = props;

  const utils = render(
    <UploadFileModal
      visible={visible}
      lessonTitle={lessonTitle}
      onClose={onClose}
      onUpload={onUpload}
    />
  );
// Helper selectors
  const getUploadArea = () => {
    const el = document.querySelector(".amodal-upload");
    if (!el) throw new Error("Upload area (.amodal-upload) not found");
    return el;
  };
// File input selector
  const getFileInput = () => {
    const input = document.querySelector(".amodal-file-input");
    if (!input) throw new Error("File input (.amodal-file-input) not found");
    return input;
  };

  const getUploadBtn = () =>
    screen.getByRole("button", { name: /upload|uploading…/i });
  const getCancelBtn = () => screen.getByRole("button", { name: /cancel/i });
  const getCloseBtn = () => document.querySelector(".amodal-close");
  const getBackdrop = () => document.querySelector(".amodal-backdrop");
  const getModal = () => document.querySelector(".amodal");

  // Helper to click the Upload button inside act (flushes microtasks)
  const clickUpload = async () => {
    await act(async () => {
      await userEvent.click(getUploadBtn());
    });
  };

  // Helper to flush any trailing microtasks (use sparingly)
  const flush = async () => {
    await act(async () => {});
  };
// Return all helpers
  return {
    ...utils,
    onClose,
    onUpload,
    getUploadArea,
    getFileInput,
    getUploadBtn,
    getCancelBtn,
    getCloseBtn,
    getBackdrop,
    getModal,
    clickUpload,
    flush,
  };
};

// Test suite for UploadFileModal

describe("UploadFileModal", () => {
 //visibility tests

  it("renders nothing when visible=false", () => {
    render(<UploadFileModal visible={false} lessonTitle="X" />);
    expect(screen.queryByText(/upload file/i)).not.toBeInTheDocument();
  });

  it("resets file, error, and busy when reopened", async () => {
    const { rerender, getFileInput, getUploadBtn, getCloseBtn } = renderModal();

    // Pick a valid file
    await userEvent.upload(
      getFileInput(),
      mkFile("briefing.pdf", "application/pdf")
    );
    expect(await screen.findByText("briefing.pdf")).toBeInTheDocument();

    // Start an upload to set busy=true
    let resolveUpload;
    const onUpload = jest.fn(
      () =>
        new Promise((res) => {
          resolveUpload = res;
        })
    );
    rerender(
      <UploadFileModal
        visible={true}
        lessonTitle="L"
        onUpload={onUpload}
        onClose={jest.fn()}
      />
    );
// Click upload to enter busy state
    await act(async () => {
      await userEvent.click(getUploadBtn());
    });
    expect(screen.getByRole("button", { name: /uploading…/i })).toBeDisabled();
    expect(getCloseBtn()).toBeDisabled();

    // Resolve async upload inside act and wait for UI to settle
    await act(async () => {
      resolveUpload();
    });
    await waitFor(() =>
      expect(screen.getByRole("button", { name: /upload/i })).toBeEnabled()
    );

    // Now toggle visibility
    rerender(
      <UploadFileModal
        visible={false}
        lessonTitle="L"
        onUpload={onUpload}
        onClose={jest.fn()}
      />
    );
    rerender(
      <UploadFileModal
        visible={true}
        lessonTitle="L"
        onUpload={onUpload}
        onClose={jest.fn()}
      />
    );

    // State cleared
    await screen.findByText(/upload file/i);
    expect(screen.queryByText("briefing.pdf")).not.toBeInTheDocument();
    const input = document.querySelector(".amodal-file-input");
    expect(input).toHaveValue("");
    expect(screen.queryByText(/please upload a file/i)).not.toBeInTheDocument();
  });

// Lesson title display test

  it("shows the provided lessonTitle in a disabled, read-only input", () => {
    renderModal({ lessonTitle: "Steep Turns" });
    const titleInput = screen.getByDisplayValue("Steep Turns");
    expect(titleInput).toBeDisabled();
    expect(titleInput).toHaveAttribute("readonly");
  });

  it("file input has proper accept attribute", () => {
    const { getFileInput } = renderModal();
    expect(getFileInput()).toHaveAttribute("accept", ".mp4,.pdf,.ppt,.pptx");
  });

// Validation tests: extension, MIME, size

  it("rejects invalid extension/MIME with banner and adds .is-invalid class", async () => {
    const { getFileInput, getUploadArea } = renderModal();

    await userEvent.upload(
      getFileInput(),
      mkFile("malware.exe", "application/octet-stream")
    );
    expect(
      await screen.findByText(/only \.mp4, \.pdf, \.ppt, \.pptx allowed\./i)
    ).toBeInTheDocument();
    expect(getUploadArea().className).toMatch(/\bis-invalid\b/);
    expect(screen.queryByText(/malware\.exe/i)).not.toBeInTheDocument();
  });
// Test: rejects allowed extension but disallowed MIME
  it("rejects allowed extension but disallowed MIME (e.g., .pdf + text/plain)", async () => {
    const { getFileInput } = renderModal();

    await userEvent.upload(
      getFileInput(),
      mkFile("looks-like.pdf", "text/plain")
    );
    expect(
      await screen.findByText(/only \.mp4, \.pdf, \.ppt, \.pptx allowed\./i)
    ).toBeInTheDocument();
    expect(screen.queryByText(/looks-like\.pdf/i)).not.toBeInTheDocument();
  });
// Test: accepts allowed extension when MIME is empty string
  it("accepts allowed extension when MIME is empty string", async () => {
    const { getFileInput, getUploadArea } = renderModal();

    await userEvent.upload(getFileInput(), mkFile("camera.mp4", ""));
    expect(await screen.findByText("camera.mp4")).toBeInTheDocument();
    expect(getUploadArea().className).not.toMatch(/\bis-invalid\b/);
  });

  it("rejects files over 1GB with clear message", async () => {
    const { getFileInput } = renderModal();
    const big = mkFile("huge.mp4", "video/mp4");
    Object.defineProperty(big, "size", {
      value: 1024 * 1024 * 1024 + 1,
    });

    await userEvent.upload(getFileInput(), big);
    expect(await screen.findByText(/file exceeds 1gb\./i)).toBeInTheDocument();
    expect(screen.queryByText(/huge\.mp4/i)).not.toBeInTheDocument();
  });
// Test: valid file clears invalid class if previously set
  it("clears .is-invalid once a valid file is selected after an invalid attempt", async () => {
    const { getFileInput, getUploadArea } = renderModal();

    await userEvent.upload(getFileInput(), mkFile("bad.xyz", "text/plain"));
    await screen.findByText(/only \.mp4, \.pdf, \.ppt, \.pptx allowed\./i);
    expect(getUploadArea().className).toMatch(/\bis-invalid\b/);

    await userEvent.upload(getFileInput(), mkFile("ok.pdf", "application/pdf"));
    await screen.findByText("ok.pdf");
    await waitFor(() =>
      expect(screen.queryByText(/only \.mp4/i)).not.toBeInTheDocument()
    );
    expect(getUploadArea().className).not.toMatch(/\bis-invalid\b/);
  });

// Upload process tests: no file, success, slide flag, onUpload error

  it("Upload with no file shows 'Please upload a file.' and clears the input value", async () => {
    const { getUploadBtn, getFileInput, clickUpload, flush } = renderModal();

    await clickUpload(); // act-wrapped
    expect(
      await screen.findByText(/please upload a file\./i)
    ).toBeInTheDocument();
    expect(getFileInput()).toHaveValue("");
    await flush();
  });
// Test: successful upload with non-slides file
  it("successful upload passes file and _willConvertSlides=false for non-slides, closes the modal", async () => {
    const onUpload = jest.fn(() => Promise.resolve());
    const onClose = jest.fn();
    const { getFileInput, clickUpload, flush } = renderModal({
      onUpload,
      onClose,
    });

    const f = mkFile("briefing.pdf", "application/pdf");
    await userEvent.upload(getFileInput(), f);
    expect(await screen.findByText("briefing.pdf")).toBeInTheDocument();

    await clickUpload();
    await waitFor(() =>
      expect(onUpload).toHaveBeenCalledWith(
        expect.objectContaining({ file: f, _willConvertSlides: false })
      )
    );
    expect(onClose).toHaveBeenCalled();
    await waitFor(() =>
      expect(
        screen.queryByRole("button", { name: /uploading…/i })
      ).not.toBeInTheDocument()
    );
    await flush();
  });
// Test: successful upload with .ppt/.pptx sets _willConvertSlides=true
  it("successful upload sets _willConvertSlides=true for .pptx", async () => {
    const onUpload = jest.fn(() => Promise.resolve());
    const { getFileInput, clickUpload, flush } = renderModal({ onUpload });

    const f = mkFile(
      "deck.pptx",
      "application/vnd.openxmlformats-officedocument.presentationml.presentation"
    );
    await userEvent.upload(getFileInput(), f);
    await screen.findByText("deck.pptx");

    await clickUpload();
    await waitFor(() =>
      expect(onUpload).toHaveBeenCalledWith(
        expect.objectContaining({ file: f, _willConvertSlides: true })
      )
    );
    await waitFor(() =>
      expect(
        screen.queryByRole("button", { name: /uploading…/i })
      ).not.toBeInTheDocument()
    );
    await flush();
  });
// Test: onUpload throws error
  it("when onUpload throws, shows error banner, re-enables actions, and does not close", async () => {
    const err = new Error("Server broke");
    const onUpload = jest.fn(() => Promise.reject(err));
    const onClose = jest.fn();

    const { getFileInput, clickUpload, flush } = renderModal({
      onUpload,
      onClose,
    });

    await userEvent.upload(getFileInput(), mkFile("ok.pdf", "application/pdf"));
    await screen.findByText("ok.pdf");

    await clickUpload();
    expect(await screen.findByText(/server broke/i)).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
    await waitFor(() =>
      expect(screen.getByRole("button", { name: /upload/i })).toBeEnabled()
    );
    await flush();
  });

// Busy state tests

  it("while busy: disables controls, adds .is-disabled, ignores backdrop", async () => {
    let resolveUpload;
    const onUpload = jest.fn(
      () =>
        new Promise((res) => {
          resolveUpload = res;
        })
    );

    const {
      getFileInput,
      getUploadBtn,
      getCancelBtn,
      getCloseBtn,
      getBackdrop,
      getUploadArea,
      flush,
    } = renderModal({ onUpload });

    await userEvent.upload(getFileInput(), mkFile("ok.pdf", "application/pdf"));
    await screen.findByText("ok.pdf");

    await act(async () => {
      await userEvent.click(getUploadBtn());
    });
    expect(screen.getByRole("button", { name: /uploading…/i })).toBeDisabled();
    expect(getCancelBtn()).toBeDisabled();
    expect(getCloseBtn()).toBeDisabled();
    expect(getUploadArea().className).toMatch(/\bis-disabled\b/);

    // Backdrop click should NOT close while busy
    await userEvent.click(getBackdrop());
    expect(onUpload).toHaveBeenCalledTimes(1);

    // Finish (act + wait)
    await act(async () => {
      resolveUpload();
    });
    await waitFor(() =>
      expect(
        screen.queryByRole("button", { name: /uploading…/i })
      ).not.toBeInTheDocument()
    );
    await flush();
  });

// Backdrop and close button tests

  it("backdrop click closes when not busy; clicks inside modal do not close", async () => {
    const onClose = jest.fn();
    const { getBackdrop, getModal } = renderModal({ onClose });

    // Inside modal -> no close
    await userEvent.click(getModal());
    expect(onClose).not.toHaveBeenCalled();

    // Backdrop -> close
    await userEvent.click(getBackdrop());
    expect(onClose).toHaveBeenCalled();
  });

//  Close button closes when not busy

  it("remove-file chip button clears selection and allows re-picking the same file", async () => {
    const { getFileInput } = renderModal();

    const f1 = mkFile("same.pdf", "application/pdf");
    await userEvent.upload(getFileInput(), f1);
    expect(await screen.findByText("same.pdf")).toBeInTheDocument();

    // Click the chip '×' (scope inside chip to avoid the modal close '×')
    const chip = screen.getByText("same.pdf").closest(".amodal-filechip");
    const chipX = within(chip).getByRole("button");
    await userEvent.click(chipX);
    await waitFor(() =>
      expect(screen.queryByText("same.pdf")).not.toBeInTheDocument()
    );

    // Re-pick same filename but a NEW File instance to guarantee change event
    const f2 = mkFile("same.pdf", "application/pdf");
    await userEvent.upload(getFileInput(), f2);
    expect(await screen.findByText("same.pdf")).toBeInTheDocument();
  });

 // Test: valid file clears invalid class if previously set

  it("marks .amodal-upload invalid only when there's an error and no file", async () => {
    const { getFileInput, getUploadArea } = renderModal();

    // Invalid selection -> error + is-invalid
    await userEvent.upload(getFileInput(), mkFile("bad.xyz", "text/plain"));
    await screen.findByText(/only \.mp4/i);
    expect(getUploadArea().className).toMatch(/\bis-invalid\b/);

    // Valid selection -> no is-invalid
    await userEvent.upload(getFileInput(), mkFile("ok.pdf", "application/pdf"));
    await screen.findByText("ok.pdf");
    expect(getUploadArea().className).not.toMatch(/\bis-invalid\b/);
  });

// Edge case and branch coverage tests

  it("onPick early return (no files) is a no-op", async () => {
    const { getFileInput } = renderModal();
    const input = getFileInput();

    // Simulate a change with no files selected
    fireEvent.change(input, { target: { files: [] } });

    // No banner, no chip
    expect(screen.queryByText(/only \.mp4/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/please select a file/i)).not.toBeInTheDocument();
    expect(document.querySelector(".amodal-filechip")).toBeNull();
  });

  it("invalid selection clears the native <input type=file> value", async () => {
    const { getFileInput } = renderModal();
    const input = getFileInput();

    // Pick an invalid file once
    await userEvent.upload(
      input,
      new File(["x"], "bad.xyz", { type: "text/plain" })
    );
    expect(
      await screen.findByText(/only \.mp4, \.pdf, \.ppt, \.pptx allowed/i)
    ).toBeInTheDocument();

    // The component clears the input value when invalid
    expect(input).toHaveValue("");
  });
// Test: successful upload with no onClose prop
  it("successful upload with no onClose prop keeps the modal open (onClose?.() no-op)", async () => {
    const onUpload = jest.fn(() => Promise.resolve());
    const { getFileInput, clickUpload, flush } = renderModal({
      onUpload,
      onClose: undefined,
    });

    await userEvent.upload(
      getFileInput(),
      new File(["x"], "ok.pdf", { type: "application/pdf" })
    );
    await screen.findByText("ok.pdf");

    await clickUpload();
    await waitFor(() => expect(onUpload).toHaveBeenCalled());
    // Still open because onClose is undefined (optional chaining no-op)
    expect(screen.getByText(/upload file/i)).toBeInTheDocument();
    await flush();
  });
// Test: uses default empty lessonTitle when prop is omitted
  it("uses default empty lessonTitle when prop is omitted", () => {
    const { container, unmount } = render(
      <UploadFileModal visible={true} onUpload={jest.fn()} />
    );
    const input = container.querySelector(".amodal-input");
    expect(input).toHaveValue("");
    unmount();
  });

  // Robust variant that doesn't rely on JSDOM populating input.value
  it("clicking the file input allows re-upload of the same filename (change still fires)", async () => {
    const { getFileInput } = renderModal();
    const input = getFileInput();

    const f1 = mkFile("doc.pdf", "application/pdf");
    await userEvent.upload(input, f1);
    await screen.findByText("doc.pdf");
    expect(input.files?.length).toBe(1); // upload registered

    // Clicking input triggers the onClick handler that clears value (JSDOM may keep files)
    await userEvent.click(input);

    // Re-upload same filename with a NEW File instance; change should fire again
    const f2 = mkFile("doc.pdf", "application/pdf");
    await userEvent.upload(input, f2);
    expect(input.files?.length).toBe(1);
    expect(await screen.findByText("doc.pdf")).toBeInTheDocument();
  });
// Test: ppt/pptx selection renders slides note span
  it("ppt/pptx selection renders the slides note span (isSlides branch)", async () => {
    const { getFileInput } = renderModal();
    await userEvent.upload(
      getFileInput(),
      new File(["x"], "deck.pptx", {
        type: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
      })
    );
    await screen.findByText("deck.pptx");
    // Note span exists (content is intentionally empty)
    expect(document.querySelector(".amodal-filechip-note")).toBeInTheDocument();
  });
// Test: visible=false transition unmounts early
  it("visible=false transition executes early-return effect and unmounts", async () => {
    const { rerender, getFileInput } = renderModal();

    // Put the component into a non-trivial state first
    await userEvent.upload(
      getFileInput(),
      new File(["x"], "ok.pdf", { type: "application/pdf" })
    );
    await screen.findByText("ok.pdf");

    // Toggle to not visible -> effect runs the `if (!visible) return;` branch, component unmounts
    rerender(<UploadFileModal visible={false} onUpload={jest.fn()} />);
    expect(screen.queryByText(/upload file/i)).not.toBeInTheDocument();
  });

// Test: onUpload rejects with no message

  it("shows fallback error message when upload rejects without a message", async () => {
    // Reject with a falsy 'message' so catch uses the default text
    const onUpload = jest.fn(() => Promise.reject({}));
    const { getFileInput, clickUpload, flush } = renderModal({ onUpload });

    await userEvent.upload(
      getFileInput(),
      new File(["x"], "ok.pdf", { type: "application/pdf" })
    );
    await screen.findByText("ok.pdf");

    await clickUpload();
    expect(
      await screen.findByText(/Failed to upload file\./i)
    ).toBeInTheDocument(); // fallback message
    await waitFor(() =>
      expect(screen.getByRole("button", { name: /upload/i })).toBeEnabled()
    );
    await flush();
  });
// Test: chip remove button disabled while busy
  it("chip remove button is disabled while busy and does not clear file until upload resolves", async () => {
    let resolveUpload;
    const onUpload = jest.fn(
      () =>
        new Promise((res) => {
          resolveUpload = res;
        })
    );
    const { getFileInput, getUploadBtn } = renderModal({ onUpload });

    const f = new File(["x"], "keepme.pdf", { type: "application/pdf" });
    await userEvent.upload(getFileInput(), f);
    await screen.findByText("keepme.pdf");

    // Start upload (busy = true)
    await act(async () => {
      await userEvent.click(getUploadBtn());
    });
    expect(screen.getByRole("button", { name: /uploading…/i })).toBeDisabled();

    // Chip X should be disabled and clicking it should do nothing
    const chip = screen.getByText("keepme.pdf").closest(".amodal-filechip");
    const chipX = within(chip).getByRole("button");
    expect(chipX).toBeDisabled();
    await userEvent.click(chipX);
    expect(screen.getByText("keepme.pdf")).toBeInTheDocument();

    // Resolve and ensure the busy state clears
    await act(async () => resolveUpload());
    await waitFor(() =>
      expect(
        screen.queryByRole("button", { name: /uploading…/i })
      ).not.toBeInTheDocument()
    );
  });

  it("backdrop click is a no-op when onClose is undefined (both idle and busy)", async () => {
 
    const idle = render(
      <UploadFileModal
        visible
        lessonTitle="Idle"
        onClose={undefined}
        onUpload={jest.fn()}
      />
    );
    const idleBackdrop = idle.container.querySelector(".amodal-backdrop");
    await userEvent.click(idleBackdrop);
    expect(
      within(idle.container).getByText(/upload file/i)
    ).toBeInTheDocument();
    idle.unmount();

  
    let resolveUpload;
    const onUpload = jest.fn(
      () =>
        new Promise((res) => {
          resolveUpload = res;
        })
    );
    const busy = render(
      <UploadFileModal
        visible
        lessonTitle="Busy"
        onClose={undefined}
        onUpload={onUpload}
      />
    );

    const busyInput = busy.container.querySelector(".amodal-file-input");
    await userEvent.upload(
      busyInput,
      new File(["x"], "busy.pdf", { type: "application/pdf" })
    );
    await screen.findByText("busy.pdf");

    await act(async () => {
      await userEvent.click(
        within(busy.container).getByRole("button", { name: /upload/i })
      );
    });

    const busyBackdrop = busy.container.querySelector(".amodal-backdrop");
    await userEvent.click(busyBackdrop);
    expect(within(busy.container).getByText("busy.pdf")).toBeInTheDocument();

    await act(async () => resolveUpload());
    await waitFor(() =>
      expect(
        within(busy.container).queryByRole("button", { name: /uploading…/i })
      ).not.toBeInTheDocument()
    );

    busy.unmount();
  });
// Test: re-selecting invalid file keeps error and is-invalid class
  it("re-selecting an invalid file keeps error banner and .is-invalid styling intact", async () => {
    const { getFileInput, getUploadArea } = renderModal();

    // First invalid selection
    await userEvent.upload(
      getFileInput(),
      new File(["x"], "bad.xyz", { type: "text/plain" })
    );
    expect(
      await screen.findByText(/Only \.mp4, \.pdf, \.ppt, \.pptx allowed\./i)
    ).toBeInTheDocument();
    expect(getUploadArea().className).toMatch(/\bis-invalid\b/);

    // Second invalid selection repeats the same error path
    await userEvent.upload(
      getFileInput(),
      new File(["x"], "stillbad.xyz", { type: "text/plain" })
    );
    expect(
      await screen.findByText(/Only \.mp4, \.pdf, \.ppt, \.pptx allowed\./i)
    ).toBeInTheDocument();
    expect(getUploadArea().className).toMatch(/\bis-invalid\b/);
  });
});
