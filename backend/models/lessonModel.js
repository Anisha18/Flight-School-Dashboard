const mongoose = require("mongoose");
const { Schema } = mongoose;
const Media = require("./subdocs/mediaSubdoc");
const lessonSchema = new Schema({
  title: { type: String, required: true },
  completed: { type: Boolean, default: false },
  editorJs: { type: Object, default: {} },
  moduleId: { type: Schema.Types.ObjectId, ref: "Module", required: true },
  order: { type: Number, default: 0 },
  tags: [{ type: String }],
  media: { type: Media, default: null },
}, {
  collection: "lesson",
  timestamps: true
});
module.exports = mongoose.model("Lesson", lessonSchema);