import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import SuccessMessage from "../components/successMessage";
// Test suite for SuccessMessage component
describe("SuccessMessage", () => {
  const mockOnClose = jest.fn();
// Setup and teardown for timers
  beforeEach(() => {
    mockOnClose.mockClear();
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });
// Tests for visibility based on show prop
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
// Tests for rendering message and close button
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
// Test for presence of close button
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
// Test for close button functionality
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
// Test for auto-close functionality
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
// Test for no auto-close when show is false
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
// Test for resetting timer on show prop change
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
