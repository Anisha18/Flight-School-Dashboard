const mongoose = require("mongoose");
const { Schema } = mongoose;
// Course schema definition
// Represents a course with its details and associated modules
const courseSchema = new Schema(
  {
    title: { type: String, required: true },
    shortTitle: { type: String, default: "" },
    author: { type: String, default: "" },
    description: { type: String, default: "" },
    creationDate: { type: Date, default: Date.now },
    sales: { type: Number, default: 0 },
    enrollments: { type: Number, default: 0 },
    published: { type: Boolean, default: false },
    authorPicture: { type: String, default: "" },
    price: { type: Number, default: 0 },
    priceId: { type: String, default: "" },
    modules: [{ type: Schema.Types.ObjectId, ref: "Module" }],
    accessGroups: [{ type: Schema.Types.ObjectId, ref: "Group" }],
    version: { type: Number, default: 1 },
  },
  {
    collection: "course",
    timestamps: true,
  }
);

module.exports = mongoose.model("Course", courseSchema);
