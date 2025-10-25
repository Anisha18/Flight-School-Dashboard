// Jest will use this instead of node_modules/axios
const axios = {
  get: jest.fn(),
  post: jest.fn(),
  put: jest.fn(),
  delete: jest.fn(),
};
module.exports = axios; 
