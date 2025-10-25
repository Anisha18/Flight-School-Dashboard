const mongoose = require("mongoose");
const Schema = mongoose.Schema;

const GroupSchema = new Schema({
  name: { type: String, required: true, trim: true },
  createdAt: { type: Date, default: Date.now },
});

GroupSchema.index(
  { name: 1 },
  { unique: true, collation: { locale: "en", strength: 2 } }
); //unique names case-insensitively
module.exports = mongoose.model("Group", GroupSchema);
