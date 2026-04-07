const mongoose = require("mongoose");

const applicationSchema = new mongoose.Schema(
  {
    userId:   { type: mongoose.Schema.Types.ObjectId, ref: "User",   required: true },
    schemeId: { type: mongoose.Schema.Types.ObjectId, ref: "Scheme", required: true },

    formData: {
      fullName:       { type: String, default: "" },
      dob:            { type: String, default: "" },
      gender:         { type: String, default: "" },
      phone:          { type: String, default: "" },
      address:        { type: String, default: "" },
      state:          { type: String, default: "" },
      income:         { type: Number, default: 0 },
      category:       { type: String, default: "" },
      bankAccount:    { type: String, default: "" },
      ifscCode:       { type: String, default: "" },
      additionalInfo: { type: String, default: "" },
    },

    // Documents the citizen has checked as ready
    documents: { type: [String], default: [] },

    // OCR verification results per document — NEW
    documentVerifications: { type: Array, default: [] },

    readinessScore:   { type: Number,    default: 0 },
    validationErrors: { type: [String],  default: [] },
    isEligible:       { type: Boolean,   default: false },

    status: {
      type: String,
      enum: ["draft", "submitted", "under_review", "approved", "rejected"],
      default: "draft",
    },

    adminRemarks: { type: String, default: "" },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Application", applicationSchema);
