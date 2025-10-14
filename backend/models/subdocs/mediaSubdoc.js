const { Schema } = require("mongoose");

const pageSchema = new Schema(
  {
    index:    { type: Number, required: true },   // 0..N-1
    title:    { type: String, default: "" },      // admin-editable
    visible:  { type: Boolean, default: true },   // hide/unhide per page
    objectKey:{ type: String, required: true },   // MinIO key for the slide PNG
  },
  { _id: false }
);

const mediaSchema = new Schema(
  {
    // what kind of binary
    kind: { type: String, enum: ["mp4", "pdf", "ppt", "pptx"], required: true },
    mime: { type: String, required: true },
    size: { type: Number, default: 0 },

    // where it is in MinIO
    objectKey: { type: String, required: true }, // original file key
    fileUrl:   { type: String, default: "" },    // optional (public bucket convenience)

    // page controls (for ppt/pptx only; empty for pdf/mp4)
    pages: { type: [pageSchema], default: [] },
  },
  { _id: false }
);

module.exports = mediaSchema;
