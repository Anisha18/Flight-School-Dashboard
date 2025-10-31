const { Schema } = require("mongoose");
// Subdocument schema for media files associated with course modules
const pageSchema = new Schema(
  {
    index: { type: Number, required: true }, 
    title: { type: String, default: "" }, 
    visible: { type: Boolean, default: true }, 
    objectKey: { type: String, required: true }, 
  },
  { _id: false }
);
// Main media subdocument schema
// Represents media files like videos, PDFs, presentations, etc.
const mediaSchema = new Schema(
  {
   
    kind: { type: String, enum: ["mp4", "pdf", "ppt", "pptx"], required: true },
    mime: { type: String, required: true },
    size: { type: Number, default: 0 },

   
    objectKey: { type: String, required: true },
    fileUrl: { type: String, default: "" },

   
    pages: { type: [pageSchema], default: [] },
  },
  { _id: false }
);

module.exports = mediaSchema;
