// src/tests/index.test.js
import React from "react";

// Mock react-dom/client with a default export object
jest.mock("react-dom/client", () => {
  const createRoot = jest.fn(() => ({ render: jest.fn() }));
  return {
    __esModule: true,
    default: { createRoot }, // index.js imports default then .createRoot
    createRoot,              // (also expose named for convenience)
  };
});

// Keep App simple
jest.mock("../App", () => ({
  __esModule: true,
  default: () => <div data-testid="app" />,
}));

// Mock reportWebVitals
jest.mock("../reportWebVitals", () => ({
  __esModule: true,
  default: jest.fn(),
}));

test("index boots React app", () => {
  // Ensure #root exists before loading index.js
  document.body.innerHTML = '<div id="root"></div>';

  let rdClient;           // will hold the SAME module instance used by index.js
  let reportWebVitals;    // same for reportWebVitals

  // Load index.js in an isolated module registry and capture the instances
  jest.isolateModules(() => {
    rdClient = require("react-dom/client");
    reportWebVitals = require("../reportWebVitals").default;

    // This runs the entry file (which calls createRoot(...).render(...))
    require("../index");
  });

  // Assert against the same mocked instance used by index.js
  expect(rdClient.default.createRoot).toHaveBeenCalledTimes(1);
  expect(rdClient.default.createRoot).toHaveBeenCalledWith(
    document.getElementById("root")
  );

  const rootInstance = rdClient.default.createRoot.mock.results[0].value;
  expect(rootInstance.render).toHaveBeenCalledTimes(1);

  expect(reportWebVitals).toHaveBeenCalledTimes(1);
});
