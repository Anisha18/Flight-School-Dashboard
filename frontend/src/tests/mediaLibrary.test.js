import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import MediaLibrary from "../pages/mediaLibrary";

// Ensure React is available globally for environments like Jest that might not have it configured by default
if (typeof global.React === "undefined") {
  global.React = React;
}


 //Mock the actual MediaLibraryTable component.
 
jest.mock("../components/mediaLibraryTable", () => {
  return function MockMediaLibraryTable() {
    return <div data-testid="media-library-table">Media Library Table</div>;
  };
});

// Mock the useNavigate hook from react-router-dom to prevent actual navigation
// and to allow us to spy on the function call (i.e., ensure it was called with the correct path).
const mockNavigate = jest.fn();
jest.mock("react-router-dom", () => ({
  useNavigate: () => mockNavigate,
}));

// Helper function to render the component under test
const renderMediaLibrary = () => {
  return render(<MediaLibrary />);
};

describe("MediaLibrary", () => {
  // Clear the mock function call history before each test
  beforeEach(() => {
    mockNavigate.mockClear();
  });

  // Test to ensure the main heading is rendered
  it("renders page heading", () => {
    renderMediaLibrary();
    expect(screen.getByText("Media Library")).toBeInTheDocument();
  });

  // Test to ensure the secondary 'Library' subtitle is present
  it("renders library subtitle", () => {
    renderMediaLibrary();
    expect(screen.getByText("Library")).toBeInTheDocument();
  });

  // Test to confirm the 'Create New Course' button exists
  it("renders create new course button", () => {
    renderMediaLibrary();
    const createButton = screen.getByText("Create New Course");
    expect(createButton).toBeInTheDocument();
  });

  // Test the core interaction: clicking the button should trigger navigation to the creation route
  it("navigates to new course page when create button clicked", () => {
    renderMediaLibrary();
    const createButton = screen.getByText("Create New Course");
    // Simulate a user click event
    fireEvent.click(createButton);
    // Assert that the mock navigate function was called with the expected path
    expect(mockNavigate).toHaveBeenCalledWith("/media/new");
  });

  // Test to confirm the mocked MediaLibraryTable component is rendered
  // We use the data-testid from the mock for a reliable selection
  it("renders media library table", () => {
    renderMediaLibrary();
    expect(screen.getByTestId("media-library-table")).toBeInTheDocument();
  });
});