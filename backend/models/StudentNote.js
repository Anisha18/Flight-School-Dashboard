const mongoose = require("mongoose");
const Schema = mongoose.Schema;

const StudentNoteSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true },
    author: { type: Schema.Types.ObjectId, ref: "Instructor" }, // optional
    content: { type: String, required: true },
  },
  { collection: "studentNote", timestamps: true }
);

module.exports = mongoose.model("StudentNote", StudentNoteSchema);
