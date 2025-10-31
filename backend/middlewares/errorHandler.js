// backend/middlewares/errorHandler.js
// Centralized error handling middleware
// to be used in Express app
function errorHandler(err, req, res, next) {
  console.error(err);
  res
    .status(500)
    .json({ message: "Internal server error", error: err.message });
}

module.exports = errorHandler;
