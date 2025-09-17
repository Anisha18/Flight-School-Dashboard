const mongoose = require("mongoose");
const Schema = mongoose.Schema;

const GroupSchema = new Schema({
  name: { type: String, required: true, trim: true, unique: true, maxlength: 60 },
  description: { type: String, default: "" },
  createdAt: { type: Date, default: Date.now }
});

// Optional: make name uniqueness case-insensitive (Mongo 3.4+)
GroupSchema.index({ name: 1 }, { unique: true, collation: { locale: "en", strength: 2 } });

module.exports = mongoose.model("Group", GroupSchema);
