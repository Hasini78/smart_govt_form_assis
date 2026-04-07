const mongoose = require("mongoose");

// Defines one field in the dynamic application form
const formFieldSchema = new mongoose.Schema({
  key:         { type: String, required: true },   // field key used in formData
  label:       { type: String, required: true },   // displayed label
  type:        { type: String, default: "text",
    enum: ["text","number","date","select","textarea","checkbox","file"] },
  required:    { type: Boolean, default: true },
  options:     { type: [String], default: [] },    // for select fields
  placeholder: { type: String, default: "" },
  section:     { type: String, default: "Personal Details" }, // groups fields into sections
  hint:        { type: String, default: "" },      // small helper text below field
}, { _id: false });

const schemeSchema = new mongoose.Schema(
  {
    schemeName:   { type: String, required: true, trim: true },
    department:   { type: String, default: "Government" },
    description:  { type: String, default: "" },
    category:     { type: String, default: "" },
    benefits:     { type: String, default: "" },
    lastDateToApply: { type: Date, default: null },
    isActive:     { type: Boolean, default: true },

    eligibilityCriteria: {
      minAge:            { type: Number, default: null },
      maxAge:            { type: Number, default: null },
      maxIncome:         { type: Number, default: null },
      allowedCategories: { type: [String], default: [] },
      allowedStates:     { type: [String], default: [] },
      gender:            { type: String, enum: ["any","male","female"], default: "any" },
    },

    requiredDocuments: { type: [String], default: ["Aadhaar Card","Income Certificate"] },

    // ── Dynamic form fields — what this scheme's form asks ──
    formFields: { type: [formFieldSchema], default: [] },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Scheme", schemeSchema);
