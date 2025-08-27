const mongoose = require("mongoose");
const { Schema } = mongoose;

const lessonSchema = new Schema({
  title: { type: String, required: true },
  completed: { type: Boolean, default: false },
  editorJs: { type: Schema.Types.Mixed },
  moduleId: { type: Schema.Types.ObjectId, ref: "Module" },
  order: { type: Number },
  tags: [String]
},{collection: "lesson"});

module.exports = mongoose.model("Lesson", lessonSchema);
