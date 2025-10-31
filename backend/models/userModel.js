const mongoose = require("mongoose");
const Schema = mongoose.Schema;

// User schema definition
// Represents a user with personal details and associations to groups and an instructor
const UserSchema = new Schema(
  {
    email: {
      type: String,
      required: true,
      lowercase: true,
      unique: true,
      trim: true,
    },
    firstName: {
      type: String,
      required: true,
      trim: true,
    },
    lastName: {
      type: String,
      required: true,
      trim: true,
    },
    flightSchool: {
      type: String,
      default: "Avia Flight School",
      trim: true,
    },
    dob: {
      type: Date,
      required: true,
    },
    enabled: {
      type: Boolean,
      default: true,
    },
    cognitoUsername: {
      type: String,
      trim: true,
    },
    tags: [
      {
        type: String,
      },
    ],
    groups: [
      {
        type: Schema.Types.ObjectId,
        ref: "Group",
        required: true,
      },
    ],
    instructor: {
      type: Schema.Types.ObjectId,
      ref: "Instructor",
      required: true,
    },
  },
  {
    collection: "user",
    timestamps: true, // optional: adds createdAt & updatedAt automatically
  }
);

// Export model
module.exports = mongoose.model("User", UserSchema);
