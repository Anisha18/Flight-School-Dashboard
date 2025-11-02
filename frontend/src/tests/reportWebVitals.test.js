/**
 * @file reportWebVitals.test.js
 * @summary Verifies the dynamic import wiring for reportWebVitals.
 */

import { waitFor } from "@testing-library/react";

jest.setTimeout(10000);

// Mock the web-vitals module
jest.mock("web-vitals", () => {
  const fns = {
    getCLS: jest.fn(),
    getFID: jest.fn(),
    getFCP: jest.fn(),
    getLCP: jest.fn(),
    getTTFB: jest.fn(),
  };
  return { __esModule: true, ...fns, default: fns };
});
// Clear mocks  after each test
afterEach(() => {
  jest.clearAllMocks();
  jest.resetModules();
});

const loadSUT = () => require("../reportWebVitals").default;
// Test: does nothing when onPerfEntry is undefined
test("does nothing when onPerfEntry is undefined", () => {
  const reportWebVitals = loadSUT();
  expect(() => reportWebVitals(undefined)).not.toThrow();
});
// Test: does nothing when onPerfEntry is not a function
test("does nothing when onPerfEntry is not a function", () => {
  const reportWebVitals = loadSUT();
  expect(() => reportWebVitals({})).not.toThrow();
});
// Test: imports web-vitals and wires all metrics to the provided callback
test("imports web-vitals and wires all metrics to the provided callback", async () => {
  const reportWebVitals = loadSUT();

  // Use a plain function to satisfy `instanceof Function`
  const onPerfEntry = function () {};

  reportWebVitals(onPerfEntry);

  const vitals = require("web-vitals");

  // Wait for the dynamic import's .then() to run and call the metric getters
  await waitFor(() => {
    expect(vitals.getCLS).toHaveBeenCalledTimes(1);
    expect(vitals.getFID).toHaveBeenCalledTimes(1);
    expect(vitals.getFCP).toHaveBeenCalledTimes(1);
    expect(vitals.getLCP).toHaveBeenCalledTimes(1);
    expect(vitals.getTTFB).toHaveBeenCalledTimes(1);

    expect(vitals.getCLS).toHaveBeenCalledWith(onPerfEntry);
    expect(vitals.getFID).toHaveBeenCalledWith(onPerfEntry);
    expect(vitals.getFCP).toHaveBeenCalledWith(onPerfEntry);
    expect(vitals.getLCP).toHaveBeenCalledWith(onPerfEntry);
    expect(vitals.getTTFB).toHaveBeenCalledWith(onPerfEntry);
  }, { timeout: 3000 });
});
