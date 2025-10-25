/**
 * @file toast.test.js
 * @summary UI tests for Toast component.
 *
 * Coverage focus:
 *  1) Visibility & lifecycle
 *  2) Auto-hide timing and manual close
 *  3) Type-based class rendering
 *  4) Cleanup behavior (clears timer on unmount)
 */

import React from "react";
import {
  render,
  screen,
  waitFor,
  fireEvent,
  act,
} from "@testing-library/react";
import Toast from "../components/Toast";

/* ----------------------------- Helpers & Fixtures ----------------------------- */

const renderToast = (props = {}) => {
  const {
    message = "Operation successful",
    type = "success",
    onClose = jest.fn(),
  } = props;

  return {
    onClose,
    ...render(<Toast message={message} type={type} onClose={onClose} />),
  };
};

/* --------------------------------- Test Suite -------------------------------- */

describe("Toast component", () => {
  /* ---------------------------- Visibility & lifecycle ---------------------------- */

  it("does not render anything when message is null/empty", () => {
    const { container } = render(<Toast message={null} onClose={jest.fn()} />);
    expect(container.firstChild).toBeNull();

    const { container: empty } = render(
      <Toast message="" onClose={jest.fn()} />
    );
    expect(empty.firstChild).toBeNull();
  });

  it("renders toast with correct message text", () => {
    renderToast({ message: "Data saved successfully" });
    expect(screen.getByText("Data saved successfully")).toBeInTheDocument();
  });

  it("renders toast with correct type class (success/error/info/warning)", () => {
    const { rerender } = renderToast({ type: "success" });
    expect(
      screen.getByText(/Operation successful/i).closest(".toast")
    ).toHaveClass("success");

    rerender(<Toast message="Oops" type="error" onClose={jest.fn()} />);
    expect(screen.getByText("Oops").closest(".toast")).toHaveClass("error");

    rerender(<Toast message="Heads up" type="info" onClose={jest.fn()} />);
    expect(screen.getByText("Heads up").closest(".toast")).toHaveClass("info");

    rerender(<Toast message="Warning!" type="warning" onClose={jest.fn()} />);
    expect(screen.getByText("Warning!").closest(".toast")).toHaveClass(
      "warning"
    );
  });

  /* --------------------------- Auto-hide & timing logic --------------------------- */

  it("automatically calls onClose after 3 seconds", async () => {
    jest.useFakeTimers();
    const { onClose } = renderToast();

    // Initially visible
    expect(screen.getByText(/Operation successful/i)).toBeInTheDocument();

    // Fast-forward timers
    act(() => {
      jest.advanceTimersByTime(3000);
    });

    await waitFor(() => {
      expect(onClose).toHaveBeenCalledTimes(1);
    });

    jest.useRealTimers();
  });

  it("clears timer on unmount to prevent memory leaks", () => {
    jest.useFakeTimers();
    const onClose = jest.fn();

    const { unmount } = renderToast({ onClose });
    unmount();

    act(() => {
      jest.advanceTimersByTime(3000);
    });

    expect(onClose).not.toHaveBeenCalled();
    jest.useRealTimers();
  });

  /* ------------------------------- Close button UX ------------------------------- */

  it("calls onClose immediately when close button is clicked", async () => {
    const { onClose } = renderToast();

    const closeBtn = screen.getByRole("button");
    expect(closeBtn).toHaveClass("toast-close");

    await act(async () => {
      fireEvent.click(closeBtn);
    });

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  /* ------------------------------ Extra edge cases ------------------------------ */

  it("handles rapid mount-unmount without throwing", () => {
    const { unmount } = renderToast();
    expect(() => unmount()).not.toThrow();
  });

  it("does not call onClose multiple times if unmounted before timeout", () => {
    jest.useFakeTimers();
    const onClose = jest.fn();

    const { unmount } = renderToast({ onClose });
    unmount();

    act(() => {
      jest.advanceTimersByTime(3000);
    });

    expect(onClose).not.toHaveBeenCalled();
    jest.useRealTimers();
  });
});
