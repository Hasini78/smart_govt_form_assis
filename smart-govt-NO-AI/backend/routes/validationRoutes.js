// ═══════════════════════════════════════════════════════════
//  MEMBER 3 — VALIDATION & READINESS ROUTES
//  File: routes/validationRoutes.js
// ═══════════════════════════════════════════════════════════

const express     = require("express");
const router      = express.Router();
const Scheme      = require("../models/Scheme");
const User        = require("../models/User");
const Application = require("../models/Application");
const {
  checkEligibility,
  detectDocumentMismatches,
  getScoreBreakdown,
  getRecommendation,
} = require("../controllers/ruleEngine");
const { verifyToken } = require("../middleware/authMiddleware");

// ─────────────────────────────────────────────────────────────
//  POST /api/validate/check
//  LIVE eligibility check — called while citizen fills the form
//  Frontend calls this on every form field change (debounced)
// ─────────────────────────────────────────────────────────────
router.post("/check", verifyToken, async (req, res) => {
  try {
    const { schemeId, formData } = req.body;
    if (!schemeId)
      return res.status(400).json({ message: "schemeId is required" });

    const [scheme, user] = await Promise.all([
      Scheme.findById(schemeId),
      User.findById(req.user.id),
    ]);
    if (!scheme) return res.status(404).json({ message: "Scheme not found" });

    const result     = checkEligibility(user, scheme, formData || {});
    const mismatches = detectDocumentMismatches(formData || {});
    const breakdown  = getScoreBreakdown(user, scheme, formData || {});
    const recommendation = getRecommendation(result.readinessScore, result.isEligible, result.errors);

    res.json({
      schemeId,
      schemeName:    scheme.schemeName,
      isEligible:    result.isEligible,
      readinessScore: result.readinessScore,
      errors:        result.errors,
      warnings:      result.warnings,
      passedRules:   result.passedRules,
      mismatches,
      breakdown:     breakdown.breakdown,
      recommendation: recommendation?.message || recommendation,
      message: result.isEligible
        ? `✅ You appear eligible for ${scheme.schemeName}`
        : `⚠️ Issues found — review errors before submitting`,
    });
  } catch (err) {
    res.status(500).json({ message: "Server error", error: err.message });
  }
});

// ─────────────────────────────────────────────────────────────
//  POST /api/validate/bulk-check
//  Check eligibility across MULTIPLE schemes at once
//  Used on the Schemes listing page to show eligible/ineligible
// ─────────────────────────────────────────────────────────────
router.post("/bulk-check", verifyToken, async (req, res) => {
  try {
    const { schemeIds } = req.body;
    if (!Array.isArray(schemeIds))
      return res.status(400).json({ message: "schemeIds must be an array" });

    const [schemes, user] = await Promise.all([
      Scheme.find({ _id: { $in: schemeIds } }),
      User.findById(req.user.id),
    ]);

    const results = schemes.map(scheme => {
      const result = checkEligibility(user, scheme, {});
      return {
        schemeId:       scheme._id,
        schemeName:     scheme.schemeName,
        isEligible:     result.isEligible,
        readinessScore: result.readinessScore,
        errorCount:     result.errors.length,
      };
    });

    res.json({ results });
  } catch (err) {
    res.status(500).json({ message: "Server error", error: err.message });
  }
});

// ─────────────────────────────────────────────────────────────
//  GET /api/validate/readiness/:applicationId
//  Full readiness report for a submitted application
// ─────────────────────────────────────────────────────────────
router.get("/readiness/:applicationId", verifyToken, async (req, res) => {
  try {
    const application = await Application.findById(req.params.applicationId)
      .populate("schemeId")
      .populate("userId", "name email age income category state phone");

    if (!application) return res.status(404).json({ message: "Application not found" });

    // Security check
    if (req.user.role === "citizen" && String(application.userId._id) !== req.user.id)
      return res.status(403).json({ message: "Access denied" });

    const scheme = application.schemeId;
    const user   = application.userId;

    const result         = checkEligibility(user, scheme, application.formData);
    const mismatches     = detectDocumentMismatches(application.formData || {});
    const breakdown      = getScoreBreakdown(user, scheme, application.formData);
    const recommendation = getRecommendation(result.readinessScore, result.isEligible, result.errors);

    const report = {
      applicationId:  application._id,
      applicantName:  user.name,
      applicantEmail: user.email,
      schemeName:     scheme.schemeName,
      department:     scheme.department,
      submittedOn:    application.createdAt,
      status:         application.status,
      adminRemarks:   application.adminRemarks,

      // Scores & eligibility
      readinessScore:  result.readinessScore,
      isEligible:      result.isEligible,
      errors:          result.errors,
      warnings:        result.warnings,
      passedRules:     result.passedRules,
      mismatches,
      breakdown:       breakdown.breakdown,
      recommendation: recommendation?.message || recommendation,

      // Document analysis
      requiredDocuments: scheme.requiredDocuments || [],
      submittedDocuments: application.formData?.documentsProvided || [],
      missingDocuments:  getMissingDocuments(
        scheme.requiredDocuments,
        application.formData?.documentsProvided
      ),

      // Eligibility summary table (for the UI)
      eligibilitySummary: buildEligibilitySummary(user, scheme),
    };

    // Update DB with latest score
    await Application.findByIdAndUpdate(application._id, {
      readinessScore:   result.readinessScore,
      validationErrors: result.errors,
      isEligible:       result.isEligible,
    });

    res.json(report);
  } catch (err) {
    res.status(500).json({ message: "Server error", error: err.message });
  }
});

// ─────────────────────────────────────────────────────────────
//  GET /api/validate/score-breakdown/:applicationId
//  Returns category-wise score for pie/bar charts in UI
// ─────────────────────────────────────────────────────────────
router.get("/score-breakdown/:applicationId", verifyToken, async (req, res) => {
  try {
    const application = await Application.findById(req.params.applicationId)
      .populate("schemeId")
      .populate("userId");

    if (!application) return res.status(404).json({ message: "Not found" });

    const breakdown = getScoreBreakdown(
      application.userId,
      application.schemeId,
      application.formData
    );

    res.json(breakdown);
  } catch (err) {
    res.status(500).json({ message: "Server error", error: err.message });
  }
});

// ─────────────────────────────────────────────────────────────
//  HELPER FUNCTIONS
// ─────────────────────────────────────────────────────────────

function getMissingDocuments(required = [], submitted = []) {
  return (required || []).filter(doc => !(submitted || []).includes(doc));
}

function buildEligibilitySummary(user, scheme) {
  const rules = scheme?.eligibilityCriteria || {};
  return {
    age: {
      label:    "Age",
      required: rules.minAge || rules.maxAge
        ? `${rules.minAge || 0} – ${rules.maxAge || "No limit"} years`
        : "No restriction",
      yours: user.age ? `${user.age} years` : "Not set",
      passed: !rules.minAge && !rules.maxAge
        ? true
        : user.age >= (rules.minAge || 0) && user.age <= (rules.maxAge || 999),
    },
    income: {
      label:    "Annual Income",
      required: rules.maxIncome ? `Up to ₹${Number(rules.maxIncome).toLocaleString("en-IN")}` : "No limit",
      yours:    user.income ? `₹${Number(user.income).toLocaleString("en-IN")}` : "Not set",
      passed:   !rules.maxIncome || (user.income && user.income <= rules.maxIncome),
    },
    category: {
      label:    "Category",
      required: rules.allowedCategories?.length ? rules.allowedCategories.join(", ").toUpperCase() : "All categories",
      yours:    user.category?.toUpperCase() || "Not set",
      passed:   !rules.allowedCategories?.length || rules.allowedCategories.map(c => c.toLowerCase()).includes((user.category || "").toLowerCase()),
    },
    state: {
      label:    "State",
      required: rules.allowedStates?.length ? rules.allowedStates.join(", ") : "All states",
      yours:    user.state || "Not set",
      passed:   !rules.allowedStates?.length || rules.allowedStates.map(s => s.toLowerCase()).includes((user.state || "").toLowerCase()),
    },
    gender: {
      label:    "Gender",
      required: rules.gender === "any" || !rules.gender ? "Any" : rules.gender,
      yours:    "Check form",
      passed:   !rules.gender || rules.gender === "any",
    },
  };
}

module.exports = router;
