const mongoose = require('mongoose');
const { Schema } = mongoose;

const lessonSchema = new Schema({
  title: { type: String, required: true },
  completed: { type: Boolean, default: false },
  editorJs: { type: Object, default: {} },
  moduleId: { type: Schema.Types.ObjectId, ref: "Module", required: true },
  order: { type: Number, default: 0 },
  tags: [{ type: String }],
  files: [{ 
    title: { type: String, required: true },
    size: { type: Number, required: true },
    fileName: { type: String, required: true, unique: true }, // 👈 NEW: Unique MinIO Key
    fileUrl: { type: String, required: true }, 
    uploadedAt: { type: Date, default: Date.now }, 
  }]
}, {
  collection: "lesson",
  timestamps: true
});

module.exports = mongoose.model("Lesson", lessonSchema);
