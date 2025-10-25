import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import MediaLibrary from "../pages/mediaLibrary";

// Ensure React is available globally
if (typeof global.React === "undefined") {
  global.React = React;
}

jest.mock("../components/mediaLibraryTable", () => {
  return function MockMediaLibraryTable() {
    return <div data-testid="media-library-table">Media Library Table</div>;
  };
});

const mockNavigate = jest.fn();
jest.mock("react-router-dom", () => ({
  useNavigate: () => mockNavigate,
}));

const renderMediaLibrary = () => {
  return render(<MediaLibrary />);
};

describe("MediaLibrary", () => {
  beforeEach(() => {
    mockNavigate.mockClear();
  });

  it("renders page heading", () => {
    renderMediaLibrary();
    expect(screen.getByText("Media Library")).toBeInTheDocument();
  });

  it("renders library subtitle", () => {
    renderMediaLibrary();
    expect(screen.getByText("Library")).toBeInTheDocument();
  });

  it("renders create new course button", () => {
    renderMediaLibrary();
    const createButton = screen.getByText("Create New Course");
    expect(createButton).toBeInTheDocument();
  });

  it("navigates to new course page when create button clicked", () => {
    renderMediaLibrary();
    const createButton = screen.getByText("Create New Course");
    fireEvent.click(createButton);
    expect(mockNavigate).toHaveBeenCalledWith("/media/new");
  });

  it("renders media library table", () => {
    renderMediaLibrary();
    expect(screen.getByTestId("media-library-table")).toBeInTheDocument();
  });
});
