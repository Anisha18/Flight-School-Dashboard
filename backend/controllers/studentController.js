const User = require('../models/userModel');

async function listStudents(req, res, next) {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    // Only return firstName + lastName, exclude _id
    const students = await User.find({}, { firstName: 1, lastName: 1, _id: 0 })
      .skip(skip)
      .limit(limit);

    const total = await User.countDocuments();

    res.json({
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
      students
    });
  } catch (err) {
    next(err);
  }
}

module.exports = { listStudents };
