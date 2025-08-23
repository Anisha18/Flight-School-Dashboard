const mongoose = require('mongoose');

// Define User schema
const userSchema = new mongoose.Schema({
  email: { type: String, required: true, unique: true },
  firstName: { type: String, required: true },
  lastName: { type: String, required: true },
  flightSchool: { type: String },
  dob: { type: Date },
  enabled: { type: Boolean, default: true },
  cognitoUsername: { type: String }
}, { collection: 'user' }); 

// Create model
const User = mongoose.model('User', userSchema);

module.exports = User;
