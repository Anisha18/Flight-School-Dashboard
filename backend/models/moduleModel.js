const mongoose = require("mongoose");
const { Schema } = mongoose;

const moduleSchema = new Schema({
  title: { type: String, required: true },
  description: { type: String },
  courseId: { type: Schema.Types.ObjectId, ref: "Course", required: true },
  lessons: [{ type: Schema.Types.ObjectId, ref: "Lesson" }],
  order: { type: Number }
},{collection: "module"});

module.exports = mongoose.model("Module", moduleSchema);
