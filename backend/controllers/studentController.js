const User = require('../models/userModel');

async function listStudents(req, res, next) {
  try {
    // Only return firstName + lastName, no pagination
    const students = await User.find({}, 'firstName lastName');

    res.json({
      total: students.length,
      students
    });
  } catch (err) {
    next(err);
  }
}

module.exports = { listStudents };
