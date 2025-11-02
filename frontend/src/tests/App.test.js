// src/tests/App.test.js
import React from "react";
import { render } from "@testing-library/react";

// Mock react-router-dom to record route declarations without rendering real pages
jest.mock("react-router-dom", () => {
  const React = require("react");

  // Internal recording store (exported via __routerTestApi)
  const recorded = {
    routes: [], 
  };

  const BrowserRouter = ({ children }) => <div data-testid="router">{children}</div>;
  const MemoryRouter = BrowserRouter;

  const Routes = ({ children }) => <div data-testid="routes">{children}</div>;
// Route component that records its props
  const Route = ({ path, index, element }) => {
    recorded.routes.push({ path: path ?? null, index: !!index, element });
    // Do NOT render element to avoid mounting real pages
    return null;
  };

  const Navigate = ({ to }) => <div data-testid="navigate" data-to={to} />;

  const A = ({ href, children, ...rest }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  );

  // Safe hook stubs
  const useNavigate = () => jest.fn();
  const useParams = () => ({});
  const useSearchParams = () => [new URLSearchParams(), jest.fn()];
  const useLocation = () => ({ pathname: "/" });
// Export the mocked components and hooks
  return {
    __esModule: true,
    // components
    BrowserRouter,
    MemoryRouter,
    Routes,
    Route,
    Navigate,
    Link: ({ to, children }) => <A href={to}>{children}</A>,
    NavLink: ({ to, children }) => <A href={to} data-navlink>{children}</A>,
    // hooks
    useNavigate,
    useParams,
    useSearchParams,
    useLocation,
    // test api to inspect what App declared
    __routerTestApi: {
      reset: () => (recorded.routes = []),
      getRoutes: () => recorded.routes.slice(),
    },
  };
});

// Import AFTER the mock so App uses our stubbed router
import * as RRD from "react-router-dom";
import App from "../App";

const setup = () => {
  RRD.__routerTestApi.reset();
  render(<App />);
  return RRD.__routerTestApi.getRoutes();
};
// Tests for App route declarations
test("App mounts and declares some routes", () => {
  const routes = setup();
  expect(Array.isArray(routes)).toBe(true);
  expect(routes.length).toBeGreaterThan(0);
});
// Test for index route redirecting to /dashboard
test("index route redirects '/' → '/dashboard'", () => {
  const routes = setup();

  // Look for explicit "/" OR an index route
  const indexOrSlash = routes.find((r) => r.index || r.path === "/");
  expect(indexOrSlash).toBeTruthy();

  // It should render a <Navigate to="/dashboard" />
  expect(indexOrSlash.element).toBeTruthy();
  expect(indexOrSlash.element.type).toBe(RRD.Navigate);
  expect(indexOrSlash.element.props.to).toBe("/dashboard");
});
// Test for wildcard route redirecting to /dashboard
test("unknown route ('*') redirects to '/dashboard'", () => {
  const routes = setup();

  const wildcard = routes.find((r) => r.path === "*");
  expect(wildcard).toBeTruthy();

  expect(wildcard.element).toBeTruthy();
  expect(wildcard.element.type).toBe(RRD.Navigate);
  expect(wildcard.element.props.to).toBe("/dashboard");
});
// Test for concrete /dashboard route
test("has a concrete '/dashboard' route in the map", () => {
  const routes = setup();

  const dashboard = routes.find((r) => r.path === "/dashboard");
  expect(dashboard).toBeTruthy();
  // can optionally assert element exists
  expect(dashboard.element).toBeTruthy();
});
