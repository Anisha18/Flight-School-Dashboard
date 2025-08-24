const mongoose = require("mongoose");
const Schema = mongoose.Schema;

const UserSchema = new Schema({
  firstName:   { type: String, required: true, trim: true },
  lastName:    { type: String, required: true, trim: true },
  email:       { type: String, required: true, lowercase: true, unique: true },
  dob:         { type: Date },  // DOB as optional unless client says required
  enabled:     { type: Boolean, default: true },
  flightSchool:{ type: String, default: "Dummy Flight School" },
  cognitoUsername: { type: String, trim: true },  // optional unless auto-created
  tags:        [{ type: String, default: "student" }],
  group:       { type: Schema.Types.ObjectId, ref: "Group", required: true },
  instructor:  { type: Schema.Types.ObjectId, ref: "Instructor", required: true },
  createdAt:   { type: Date, default: Date.now }
}, { collection: "user" });

module.exports = mongoose.model("User", UserSchema);
