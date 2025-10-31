const Instructor = require("../models/instructorModel");
// Create a new instructor
exports.createInstructor = async (req, res) => {
  try {
    const instructor = new Instructor({
      firstName: req.body.firstName,
      lastName: req.body.lastName,
      email: req.body.email,
    });
    const saved = await instructor.save();
    res.status(201).json(saved);
  } catch (err) {
    res.status(500).json({ message: "Failed to create instructor" });
  }
};
// Get all instructors
exports.getInstructors = async (req, res) => {
  try {
    const instructors = await Instructor.find()
      .select("_id firstName lastName")
      .lean();
    res.json(instructors);
  } catch (err) {
    res.status(500).json({ message: "Failed to fetch instructors" });
  }
};
