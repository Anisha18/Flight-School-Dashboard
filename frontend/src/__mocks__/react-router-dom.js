// __mocks__/react-router-dom.js
// const React = require("react");

// module.exports = {
//   useNavigate: () => jest.fn(),
//   useSearchParams: () => [new URLSearchParams(), jest.fn()],
//   BrowserRouter: ({ children }) => React.createElement("div", null, children),
//   Link: ({ to, children }) => React.createElement("a", { href: to }, children),
//   NavLink: ({ to, children }) =>
//     React.createElement("a", { href: to }, children),
// };

const React = require("react");

const mockNavigate = jest.fn();

function useNavigate() {
  return mockNavigate;
}

function useSearchParams() {
  return [new URLSearchParams("id=course123"), jest.fn()];
}

function BrowserRouter({ children }) {
  return React.createElement("div", null, children);
}

function Link({ to, children }) {
  return React.createElement("a", { href: to }, children);
}

module.exports = {
  useNavigate,
  useSearchParams,
  BrowserRouter,
  Link,
  __mockNavigate: mockNavigate,
};
