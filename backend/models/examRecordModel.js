const mongoose = require("mongoose");
const { Schema } = mongoose;
// ExamRecord schema definition
// Represents a record of a user's attempt at an exam
const examRecordSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true },
    exam: { type: Schema.Types.ObjectId, ref: "Exam", required: true },
    cts: { type: Date, default: Date.now }, // created timestamp
    uts: { type: Date, default: Date.now }, // updated timestamp
    finishTime: { type: Date },
    correctAnswers: { type: Number, default: 0 },
  },
  {
    collection: "examRecord",
    timestamps: true, // optional: adds createdAt & updatedAt automatically
  }
);

module.exports = mongoose.model("ExamRecord", examRecordSchema);
