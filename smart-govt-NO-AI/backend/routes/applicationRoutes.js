const express     = require("express");
const router      = express.Router();
const Application = require("../models/Application");
const Scheme      = require("../models/Scheme");
const User        = require("../models/User");
const { checkEligibility } = require("../controllers/ruleEngine");
const { verifyToken }      = require("../middleware/authMiddleware");

// ── POST /api/application/apply ───────────────────────────
// Citizen submits an application for a scheme
router.post("/apply", verifyToken, async (req, res) => {
  try {
    const { schemeId, formData } = req.body;

    if (!schemeId || !formData)
      return res.status(400).json({ message: "schemeId and formData are required" });

    const scheme = await Scheme.findById(schemeId);
    if (!scheme) return res.status(404).json({ message: "Scheme not found" });

    const user = await User.findById(req.user.id);

    // Run the rule engine
    const { isEligible, readinessScore, errors } = checkEligibility(user, scheme, formData);

    // Check if already applied
    const alreadyApplied = await Application.findOne({
      userId: req.user.id,
      schemeId,
      status: { $ne: "rejected" },
    });
    if (alreadyApplied)
      return res.status(409).json({ message: "You have already applied for this scheme" });

    const application = await Application.create({
      userId:   req.user.id,
      schemeId,
      formData,
      isEligible,
      readinessScore,
      validationErrors: errors,
      status: "submitted",
    });

    res.status(201).json({
      message: "Application submitted successfully",
      application,
      readinessScore,
      isEligible,
      errors,
    });
  } catch (err) {
    res.status(500).json({ message: "Server error", error: err.message });
  }
});

// ── POST /api/application/draft ───────────────────────────
// Save as draft without submitting
router.post("/draft", verifyToken, async (req, res) => {
  try {
    const { schemeId, formData } = req.body;

    const scheme = await Scheme.findById(schemeId);
    const user   = await User.findById(req.user.id);
    const { isEligible, readinessScore, errors } = checkEligibility(user, scheme, formData || {});

    // Upsert draft
    const draft = await Application.findOneAndUpdate(
      { userId: req.user.id, schemeId, status: "draft" },
      { formData, isEligible, readinessScore, validationErrors: errors },
      { new: true, upsert: true }
    );

    res.json({ message: "Draft saved", draft, readinessScore, errors });
  } catch (err) {
    res.status(500).json({ message: "Server error", error: err.message });
  }
});

// ── GET /api/application/my ───────────────────────────────
// Citizen sees their own applications
router.get("/my", verifyToken, async (req, res) => {
  try {
    const applications = await Application.find({ userId: req.user.id })
      .populate("schemeId", "schemeName department category")
      .sort({ createdAt: -1 });
    res.json(applications);
  } catch (err) {
    res.status(500).json({ message: "Server error", error: err.message });
  }
});

// ── GET /api/application/:id ──────────────────────────────
// Get single application detail
router.get("/:id", verifyToken, async (req, res) => {
  try {
    const app = await Application.findById(req.params.id)
      .populate("schemeId")
      .populate("userId", "name email phone");

    if (!app) return res.status(404).json({ message: "Application not found" });

    // Citizens can only see their own
    if (req.user.role === "citizen" && String(app.userId._id) !== req.user.id)
      return res.status(403).json({ message: "Access denied" });

    res.json(app);
  } catch (err) {
    res.status(500).json({ message: "Server error", error: err.message });
  }
});

// ── DELETE /api/application/:id ───────────────────────────
// Citizen can withdraw a submitted application
router.delete("/:id", verifyToken, async (req, res) => {
  try {
    const app = await Application.findById(req.params.id);
    if (!app) return res.status(404).json({ message: "Application not found" });
    if (String(app.userId) !== req.user.id)
      return res.status(403).json({ message: "Access denied" });
    if (app.status === "approved")
      return res.status(400).json({ message: "Cannot withdraw an approved application" });

    await Application.findByIdAndDelete(req.params.id);
    res.json({ message: "Application withdrawn" });
  } catch (err) {
    res.status(500).json({ message: "Server error", error: err.message });
  }
});

module.exports = router;
