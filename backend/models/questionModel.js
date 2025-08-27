const mongoose = require("mongoose");
const { Schema } = mongoose;

const questionSchema = new Schema({
  body: { type: String, required: true },
  answerList: [String],
  correctAnswerList: [String],
  tags: [String]
});

module.exports = mongoose.model("Question", questionSchema);
