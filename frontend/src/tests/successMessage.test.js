import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import SuccessMessage from "../components/successMessage";

describe("SuccessMessage", () => {
  const mockOnClose = jest.fn();

  beforeEach(() => {
    mockOnClose.mockClear();
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it("does not render when show is false", () => {
    render(
      <SuccessMessage
        show={false}
        message="Test message"
        onClose={mockOnClose}
      />
    );
    expect(screen.queryByText("Test message")).not.toBeInTheDocument();
  });

  it("renders message when show is true", () => {
    render(
      <SuccessMessage
        show={true}
        message="Success message"
        onClose={mockOnClose}
      />
    );
    expect(screen.getByText("Success message")).toBeInTheDocument();
  });

  it("renders close button", () => {
    render(
      <SuccessMessage
        show={true}
        message="Test message"
        onClose={mockOnClose}
      />
    );
    const closeButton = screen.getByRole("button");
    expect(closeButton).toBeInTheDocument();
  });

  it("calls onClose when close button clicked", async () => {
    render(
      <SuccessMessage
        show={true}
        message="Test message"
        onClose={mockOnClose}
      />
    );
    const closeButton = screen.getByRole("button");
    await userEvent.click(closeButton);
    expect(mockOnClose).toHaveBeenCalledTimes(1);
  });

  it("auto-closes after 3 seconds", () => {
    render(
      <SuccessMessage
        show={true}
        message="Test message"
        onClose={mockOnClose}
      />
    );

    jest.advanceTimersByTime(3000);

    expect(mockOnClose).toHaveBeenCalledTimes(1);
  });

  it("clears timer when component unmounts", () => {
    const { unmount } = render(
      <SuccessMessage
        show={true}
        message="Test message"
        onClose={mockOnClose}
      />
    );

    unmount();
    jest.advanceTimersByTime(3000);

    expect(mockOnClose).not.toHaveBeenCalled();
  });

  it("resets timer when show prop changes", () => {
    const { rerender } = render(
      <SuccessMessage
        show={false}
        message="Test message"
        onClose={mockOnClose}
      />
    );

    rerender(
      <SuccessMessage
        show={true}
        message="Test message"
        onClose={mockOnClose}
      />
    );

    jest.advanceTimersByTime(3000);
    expect(mockOnClose).toHaveBeenCalledTimes(1);
  });
});
