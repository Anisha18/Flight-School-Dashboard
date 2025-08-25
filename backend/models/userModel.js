const mongoose = require("mongoose");
const Schema = mongoose.Schema;

const UserSchema = new Schema({
  firstName:   { type: String, required: true, trim: true },
  lastName:    { type: String, required: true, trim: true },
  email:       { type: String, required: true, lowercase: true, unique: true },
  dob:         { type: Date, required: true }, 
  enabled:     { type: Boolean, default: true },
  flightSchool:{ type: String, default: "Avia Flight School" },
  cognitoUsername: { type: String, trim: true },  // Optional unless auto-provisioned
  tags:        [{ type: String}],
  group:       { type: Schema.Types.ObjectId, ref: "Group", required: true },
  instructor:  { type: Schema.Types.ObjectId, ref: "Instructor", required: true },
  createdAt:   { type: Date, default: Date.now }
}, { collection: "user" });

module.exports = mongoose.model("User", UserSchema);
