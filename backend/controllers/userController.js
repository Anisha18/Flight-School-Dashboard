const User = require("../models/userModel");
const { validationResult } = require("express-validator");

// ---- Create User ----
exports.createUser = async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty())
    return res.status(400).json({ message: "Invalid input", errors: errors.array() });

  const { firstName, lastName, email, dob, groupId, instructorId } = req.body;
  try {
    const exists = await User.findOne({ email }).lean();
    if (exists) return res.status(409).json({ message: "Email already exists" });

    const user = new User({
      firstName,
      lastName,
      email,
      dob,
      group: groupId,
      instructor: instructorId
    });
    const saved = await user.save();

    res.status(201).json({
      id: saved._id,
      firstName: saved.firstName,
      lastName: saved.lastName,
      email: saved.email,
      dob: saved.dob,
      group: saved.group,
      instructor: saved.instructor
    });
  } catch (err) {
    res.status(500).json({ message: "Server error while creating user" });
  }
};

// ---- List Students ----
exports.listStudents = async (req, res, next) => {
  try {
    // Fetch students with group populated
    const students = await User.find({}, "firstName lastName group")
      .populate("group", "name")  // only get the 'name' field from Group
      .lean();

    res.json({
      total: students.length,
      students
    });
  } catch (err) {
    next(err);
  }
};