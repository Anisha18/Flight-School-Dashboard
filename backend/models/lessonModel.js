const mongoose = require("mongoose");
const { Schema } = mongoose;
const Media = require("./subdocs/mediaSubdoc");
// Lesson schema definition 
// Represents a lesson with its content and metadata
const lessonSchema = new Schema(
  {
    title: { type: String, required: true },
    completed: { type: Boolean, default: false },
    editorJs: Object,
    savedItems: [
      {
        type: { type: String, enum: ["text", "image"], required: true },
        content: String,
        imageUrl: String,
        order: Number,
      },
    ],
    moduleId: { type: Schema.Types.ObjectId, ref: "Module", required: true },
    order: { type: Number, default: 0 },
    tags: [{ type: String }],
    media: { type: Media, default: null },
  },
  {
    collection: "lesson",
    timestamps: true,
  }
);
module.exports = mongoose.model("Lesson", lessonSchema);
