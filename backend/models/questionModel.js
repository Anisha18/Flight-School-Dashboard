const mongoose = require("mongoose");
const { Schema } = mongoose;
// Question schema definition
// Represents a question with its possible answers and correct answers
const questionSchema = new Schema(
  {
    body: { type: String, required: true },
    answerList: [String],
    correctAnswerList: [String],
    tags: [String],
  },
  { collection: "question" }
);

module.exports = mongoose.model("Question", questionSchema);
