const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
  {
    name:     { type: String, required: true, trim: true },
    email:    { type: String, required: true, unique: true, lowercase: true },
    password: { type: String, required: true },
    phone:    { type: String, default: "" },
    address:  { type: String, default: "" },
    role:     { type: String, enum: ["citizen", "admin"], default: "citizen" },
    // Profile fields used in eligibility checks
    age:      { type: Number, default: null },
    income:   { type: Number, default: null },  // annual income in INR
    category: { type: String, enum: ["general", "obc", "sc", "st", ""], default: "" },
    state:    { type: String, default: "" },
  },
  { timestamps: true }
);

module.exports = mongoose.model("User", userSchema);
