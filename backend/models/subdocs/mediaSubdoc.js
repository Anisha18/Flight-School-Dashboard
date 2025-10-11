const { Schema } = require("mongoose");
const pageSchema = new Schema({
  index:   { type: Number, required: true }, // 0..N-1
  title:   { type: String, default: "" },    // admin-editable
  visible: { type: Boolean, default: true }, // hide/unhide per page
  objectKey: { type: String, default: "" },  // optional (e.g., per-page thumbnail)
}, { _id: false });
const mediaSchema = new Schema({
  // what kind of binary
  kind: { type: String, enum: ["mp4", "pdf", "ppt", "pptx"], required: true },
  mime: { type: String, required: true },
  size: { type: Number, default: 0 },
  // where it is in MinIO
  objectKey: { type: String, required: true }, // MinIO key (a.k.a. fileName you generated)
  fileUrl:   { type: String, default: "" },    // optional convenience (works if bucket is public)
  // page controls (for pdf/ppt/pptx only; empty for mp4)
  pages: { type: [pageSchema], default: [] },
}, { _id: false });
module.exports = mediaSchema;