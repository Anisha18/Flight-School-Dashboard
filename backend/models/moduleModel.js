const mongoose = require("mongoose");
const { Schema } = mongoose;

const moduleSchema = new Schema(
  {
    title: { type: String, required: true },
    description: { type: String, default: "" },
    courseId: { type: Schema.Types.ObjectId, ref: "Course", required: true },
    lessons: [{ type: Schema.Types.ObjectId, ref: "Lesson" }],
    order: { type: Number, default: 0 },
  },
  {
    collection: "module",
    timestamps: true,
  }
);

/**
 * Enforce: title is unique WITHIN a course.
 * Case-insensitive uniqueness via collation.
 */
moduleSchema.index(
  { courseId: 1, title: 1 },
  { unique: true, collation: { locale: "en", strength: 2 } }
);

module.exports = mongoose.model("Module", moduleSchema);
