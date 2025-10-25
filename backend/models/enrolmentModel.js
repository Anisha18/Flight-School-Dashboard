const mongoose = require("mongoose");
const { Schema } = mongoose;

const enrolmentSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true },
    course: { type: Schema.Types.ObjectId, ref: "Course", required: true },
    createdDate: { type: Date, default: Date.now },
    expiryDate: { type: Date },
    completedLessons: [{ type: Schema.Types.ObjectId, ref: "Lesson" }],

    // revisionQuestion holds lessonId and answers
    revisionQuestion: {
      type: Map,
      of: new Schema(
        {
          _id: String,
          answers: [String],
          lessonId: { type: Schema.Types.ObjectId, ref: "Lesson" },
        },
        { _id: false }
      ),
    },
  },
  {
    collection: "enrollment",
    timestamps: true, // optional: adds createdAt & updatedAt automatically
  }
);

module.exports = mongoose.model("Enrolment", enrolmentSchema);
