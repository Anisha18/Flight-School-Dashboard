const mongoose = require("mongoose");
const { Schema } = mongoose;

const questionRecordSchema = new Schema(
  {
    examRecord: {
      type: Schema.Types.ObjectId,
      ref: "ExamRecord",
      required: true,
    },
    question: { type: Schema.Types.ObjectId, ref: "Question", required: true },
    correct: { type: Boolean, default: false },
    answers: [String],
    cts: { type: Date, default: Date.now },
    uts: { type: Date, default: Date.now },
  },
  { collection: "questionRecord" }
);

module.exports = mongoose.model("QuestionRecord", questionRecordSchema);
