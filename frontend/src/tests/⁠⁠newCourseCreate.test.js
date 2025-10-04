/**
 * @file newCourseCreate.test.js
 *
 * End-to-end style unit tests for the NewCourseCreate component.
 * Focus: course creation form validation, group selection, and submit flows.
 *
 * Key patterns:
 * - Mock axios (GET for groups, POST for course creation).
 * - Wait for async effects (group data) before interacting with UI.
 * - Use Testing Library queries that reflect user behavior (getByRole, getByLabelText, etc.).
 */

import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { BrowserRouter } from "react-router-dom";
import NewCourseCreate from "../components/newCourseCreate";
import axios from "axios";

// We mock axios for all tests in this file
jest.mock("axios");

// Helper: render the component with router context
const renderNewCourseCreate = (opts = {}) => {
  const {
    groupList = [
      { _id: "g1", name: "RPL Group" },
      { _id: "g2", name: "PPL Group" },
    ],
    postShouldFail = false,
  } = opts;

  // Ensure component sees an API base
  process.env.REACT_APP_API_BASE = "http://api";

  // Default GET mock for groups
  axios.get.mockImplementation((url) => {
    if (url.endsWith("/api/groups")) {
      return Promise.resolve({ data: groupList });
    }
    return Promise.resolve({ data: {} });
  });

  // Default POST mock (create course)
  if (postShouldFail) {
    axios.post.mockRejectedValue({
      response: { data: { message: "Course creation failed" } },
    });
  } else {
    axios.post.mockResolvedValue({
      data: { _id: "new-course-id", title: "Test Course" },
    });
  }

  //   const utils = render(
  //     <BrowserRouter>
  //       <NewCourseCreate />
  //     </BrowserRouter>
  //   );
  return render(
    <BrowserRouter>
      <NewCourseCreate />
    </BrowserRouter>
  );

  //   return { ...utils };
};

beforeEach(() => {
  jest.clearAllMocks();
});

/* -------------------------------------------------------------------------- */
/*                               TESTS BEGIN                                   */
/* -------------------------------------------------------------------------- */

describe("NewCourseCreate component (.js)", () => {
  //   beforeEach(() => {
  //     jest.clearAllMocks();
  //   });

  /**
   * Test: Component renders with all required form sections.
   * Expectation: All main sections (Course Title, Groups, Upload, Module, Lesson) are visible.
   */
  test("renders all form sections correctly", async () => {
    renderNewCourseCreate();

    // Wait for groups to load
    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(1));

    // Check main sections
    expect(screen.getByText("Course Title")).toBeInTheDocument();
    expect(screen.getByText("Student Access Groups")).toBeInTheDocument();
    expect(screen.getByText("Upload")).toBeInTheDocument();
    expect(screen.getByText("Module Title")).toBeInTheDocument();
    expect(screen.getByText("Lesson Title")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Create Course/i })
    ).toBeInTheDocument();
  });

  /**
   * Test: Groups load from API and can be selected/deselected.
   * Expectation: Groups render and clicking toggles selection state.
   */
  test("loads and displays groups with selection functionality", async () => {
    renderNewCourseCreate();

    // Wait for groups API call
    await waitFor(() =>
      expect(axios.get).toHaveBeenCalledWith("http://api/api/groups")
    );

    // Groups should be visible
    expect(await screen.findByText("RPL Group")).toBeInTheDocument();
    expect(screen.getByText("PPL Group")).toBeInTheDocument();

    // Click to select RPL Group
    const alphaGroup = screen.getByText("RPL Group");
    await userEvent.click(alphaGroup);

    // Should have selected class (assuming CSS class changes)
    expect(alphaGroup.closest("span")).toHaveClass("selected");

    // Click again to deselect
    await userEvent.click(alphaGroup);
    expect(alphaGroup.closest("span")).not.toHaveClass("selected");
  });

  /**
   * Test: Create Course button is disabled when course title is empty.
   * Expectation: Button is disabled initially and enabled when title is entered.
   */
  test("enables Create Course button only when course title is provided", async () => {
    renderNewCourseCreate();
    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(1));

    const createButton = screen.getByRole("button", { name: /Create Course/i });
    const courseInput = screen.getByPlaceholderText(
      /Please enter course title/i
    );

    // Button should be disabled initially
    await userEvent.click(createButton);
    expect(axios.post).not.toHaveBeenCalled();

    // Type course title
    await userEvent.type(courseInput, "Test Course");

    // Button should now be enabled
    await userEvent.click(createButton);
    await waitFor(() => expect(axios.post).toHaveBeenCalledTimes(1));

    // // Clear title
    // await userEvent.clear(courseInput);

    // // Button should be disabled again
    // expect(createButton).toBeDisabled();
  });

  /**
   * Test: Form inputs accept user input correctly.
   * Expectation: All input fields update their values when typed into.
   */
  test("accepts input in all form fields", async () => {
    renderNewCourseCreate();
    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(1));

    const courseInput = screen.getByPlaceholderText(
      /Please enter course title/i
    );
    const moduleInput = screen.getByPlaceholderText(/e\.g\.?\s+Pre Solo/i);
    const lessonInput = screen.getByPlaceholderText(
      /e\.g\.?\s+Medium Level Turns/i
    );

    // Type in all inputs
    await userEvent.type(courseInput, "Introduction to Aviation");
    await userEvent.type(moduleInput, "Pre Solo Training");
    await userEvent.type(lessonInput, "Basic Flight Controls");

    // Check values
    expect(courseInput).toHaveValue("Introduction to Aviation");
    expect(moduleInput).toHaveValue("Pre Solo Training");
    expect(lessonInput).toHaveValue("Basic Flight Controls");
  });

  /**
   * Test: Successful course creation calls API and shows success message.
   * Expectation: POST is called with correct data and success message appears.
   */
  test("creates course successfully with valid data", async () => {
    renderNewCourseCreate();
    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(1));

    // Fill course title (minimum required)
    const courseInput = screen.getByPlaceholderText(
      /Please enter course title/i
    );
    await userEvent.type(courseInput, "Test Course");

    // Select a group
    const alphaGroup = await screen.findByText("RPL Group");
    await userEvent.click(alphaGroup);

    // Optional: fill other fields
    const moduleInput = screen.getByPlaceholderText(/e\.g\.?\s+Pre Solo/i);
    const lessonInput = screen.getByPlaceholderText(
      /e\.g\.?\s+Medium Level Turns/i
    );
    await userEvent.type(moduleInput, "Test Module");
    await userEvent.type(lessonInput, "Test Lesson");

    // Submit form
    const createButton = screen.getByRole("button", { name: /Create Course/i });
    await userEvent.click(createButton);

    // Check API call
    await waitFor(() => expect(axios.post).toHaveBeenCalledTimes(1));

    const [url, payload] = axios.post.mock.calls[0];
    expect(url).toMatch(/\/api\/course$/);
    expect(payload).toEqual({
      title: "Test Course",
      moduleTitle: "Test Module",
      lessonTitle: "Test Lesson",
      accessGroups: ["g1"], // RPL Group ID
    });

    // Check success message
    // expect(
    //   await screen.findByText(/Course created successfully/i)
    // ).toBeInTheDocument();
    let successEl;
    try {
      successEl = await screen.findByRole("alert", {
        name: /course created successfully/i,
      });
    } catch {
      successEl = await screen.findByText(/course created successfully/i);
    }
    expect(successEl).toBeInTheDocument();
  });

  /**
   * Test: Shows error message when course creation fails.
   * Expectation: Error message from server is displayed.
   */
  test("shows error message when course creation fails", async () => {
    renderNewCourseCreate({ postShouldFail: true });
    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(1));

    // Fill minimum required field
    const courseInput = screen.getByPlaceholderText(
      /Please enter course title/i
    );
    await userEvent.type(courseInput, "Test Course");

    // Submit form
    const createButton = screen.getByRole("button", { name: /Create Course/i });
    await userEvent.click(createButton);

    // Check error message appears
    expect(
      await screen.findByText(/(Error creating course|failed|error)/i)
    ).toBeInTheDocument();
  });

  /**
   * Test: Form resets after successful submission.
   * Expectation: All fields are cleared after successful course creation.
   */
  test("resets form after successful submission", async () => {
    renderNewCourseCreate();
    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(1));

    // Fill form
    const courseInput = screen.getByPlaceholderText(
      /Please enter course title/i
    );
    const moduleInput = screen.getByPlaceholderText(/e\.g\.?\s+Pre Solo/i);
    const lessonInput = screen.getByPlaceholderText(
      /e\.g\.?\s+Medium Level Turns/i
    );

    await userEvent.type(courseInput, "Test Course");
    await userEvent.type(moduleInput, "Test Module");
    await userEvent.type(lessonInput, "Test Lesson");

    // Select group
    const alphaGroup = await screen.findByText("RPL Group");
    await userEvent.click(alphaGroup);

    // Submit
    const createButton = screen.getByRole("button", { name: /Create Course/i });
    await userEvent.click(createButton);

    // Wait for success
    await waitFor(() => expect(axios.post).toHaveBeenCalledTimes(1));

    // Wait a bit for form reset to occur
    await waitFor(() => {
      expect(courseInput).toHaveValue("");
      expect(moduleInput).toHaveValue("");
      expect(lessonInput).toHaveValue("");
    });

    // Group should be deselected
    expect(alphaGroup.closest("span")).not.toHaveClass("selected");
  });

  /**
   * Test: Handles empty groups list gracefully.
   * Expectation: Shows loading message when no groups are available.
   */
  test("handles empty groups list", async () => {
    renderNewCourseCreate({ groupList: [] });
    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(1));

    // Should show loading message
    expect(screen.getByText(/Loading groups/i)).toBeInTheDocument();
  });
});
