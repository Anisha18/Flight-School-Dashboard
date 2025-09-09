const mongoose = require("mongoose");
const { Schema } = mongoose;

const courseSchema = new Schema({
  title: { type: String, required: true },
  shortTitle: { type: String },
  author: { type: String },
  description: { type: String },
  creationDate: { type: Date, default: Date.now },
  sales: { type: Number, default: 0 },
  enrollments: { type: Number, default: 0 },
  published: { type: Boolean, default: false },
  authorPicture: { type: String },
  price: { type: Number },
  priceId: { type: String },
  modules: [{ type: Schema.Types.ObjectId, ref: "Module" }]
}, {
  collection: "course",
  timestamps: true // optional: adds createdAt & updatedAt automatically
});

module.exports = mongoose.model("Course", courseSchema);
