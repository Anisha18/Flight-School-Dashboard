const mongoose = require("mongoose");
const Schema = mongoose.Schema;
// Instructor schema definition
// Represents an instructor with personal details
const InstructorSchema = new Schema({
  firstName: { type: String, required: true, trim: true },
  lastName: { type: String, trim: true },
  email: { type: String, required: true, lowercase: true, unique: true },
  createdAt: { type: Date, default: Date.now },
});

module.exports = mongoose.model("Instructor", InstructorSchema);
