const mongoose = require("mongoose");
const { Schema } = mongoose;
// Exam schema definition
// Represents an exam with its details and associated questions
const examSchema = new Schema(
  {
    examName: { type: String, required: true },
    minutes: { type: Number },
    tags: [String],
    questions: [{ type: Schema.Types.ObjectId, ref: "Question" }],
  },
  {
    collection: "exam",
  },
  { timestamps: true }
);

module.exports = mongoose.model("Exam", examSchema);
