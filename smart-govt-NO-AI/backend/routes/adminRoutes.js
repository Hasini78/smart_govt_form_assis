const express     = require("express");
const router      = express.Router();
const Application = require("../models/Application");
const User        = require("../models/User");
const Scheme      = require("../models/Scheme");
const { verifyAdmin } = require("../middleware/authMiddleware");

// All routes here are admin-only

// ── GET /api/admin/dashboard ──────────────────────────────
// Dashboard stats for admin
router.get("/dashboard", verifyAdmin, async (req, res) => {
  try {
    const [
      totalUsers,
      totalSchemes,
      totalApplications,
      submitted,
      approved,
      rejected,
      underReview,
    ] = await Promise.all([
      User.countDocuments({ role: "citizen" }),
      Scheme.countDocuments({ isActive: true }),
      Application.countDocuments(),
      Application.countDocuments({ status: "submitted" }),
      Application.countDocuments({ status: "approved" }),
      Application.countDocuments({ status: "rejected" }),
      Application.countDocuments({ status: "under_review" }),
    ]);

    res.json({
      totalUsers,
      totalSchemes,
      totalApplications,
      statusBreakdown: { submitted, approved, rejected, underReview },
    });
  } catch (err) {
    res.status(500).json({ message: "Server error", error: err.message });
  }
});

// ── GET /api/admin/applications ───────────────────────────
// View all applications with filters
router.get("/applications", verifyAdmin, async (req, res) => {
  try {
    const { status, schemeId, page = 1, limit = 20 } = req.query;
    const filter = {};
    if (status)   filter.status   = status;
    if (schemeId) filter.schemeId = schemeId;

    const applications = await Application.find(filter)
      .populate("userId",   "name email phone")
      .populate("schemeId", "schemeName department")
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit));

    const total = await Application.countDocuments(filter);
    res.json({ applications, total, page: Number(page), pages: Math.ceil(total / limit) });
  } catch (err) {
    res.status(500).json({ message: "Server error", error: err.message });
  }
});

// ── PUT /api/admin/applications/:id/status ────────────────
// Approve, reject or mark as under review
router.put("/applications/:id/status", verifyAdmin, async (req, res) => {
  try {
    const { status, adminRemarks } = req.body;
    const validStatuses = ["under_review", "approved", "rejected"];
    if (!validStatuses.includes(status))
      return res.status(400).json({ message: `Status must be one of: ${validStatuses.join(", ")}` });

    const application = await Application.findByIdAndUpdate(
      req.params.id,
      { status, adminRemarks },
      { new: true }
    ).populate("userId", "name email").populate("schemeId", "schemeName");

    if (!application) return res.status(404).json({ message: "Application not found" });

    res.json({ message: `Application ${status}`, application });
  } catch (err) {
    res.status(500).json({ message: "Server error", error: err.message });
  }
});

// ── GET /api/admin/users ──────────────────────────────────
// View all citizens
router.get("/users", verifyAdmin, async (req, res) => {
  try {
    const users = await User.find({ role: "citizen" }).select("-password").sort({ createdAt: -1 });
    res.json(users);
  } catch (err) {
    res.status(500).json({ message: "Server error", error: err.message });
  }
});

// ── POST /api/admin/create-admin ──────────────────────────
// Create another admin user (only existing admin can do this)
router.post("/create-admin", verifyAdmin, async (req, res) => {
  try {
    const bcrypt = require("bcryptjs");
    const User   = require("../models/User");
    const { name, email, password } = req.body;

    const existing = await User.findOne({ email });
    if (existing) return res.status(409).json({ message: "Email already exists" });

    const hashed = await bcrypt.hash(password, 10);
    const admin  = await User.create({ name, email, password: hashed, role: "admin" });
    res.status(201).json({ message: "Admin created", admin: { id: admin._id, name: admin.name, email: admin.email } });
  } catch (err) {
    res.status(500).json({ message: "Server error", error: err.message });
  }
});

module.exports = router;
