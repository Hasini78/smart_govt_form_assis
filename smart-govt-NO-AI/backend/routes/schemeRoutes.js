const express = require("express");
const router  = express.Router();
const Scheme  = require("../models/Scheme");
const { verifyToken, verifyAdmin } = require("../middleware/authMiddleware");

// ── GET /api/schemes ──────────────────────────────────────
// Public — get all active schemes (citizens browse this)
router.get("/", async (req, res) => {
  try {
    const { category, search } = req.query;
    const filter = { isActive: true };

    if (category) filter.category = category;
    if (search)   filter.schemeName = { $regex: search, $options: "i" };

    const schemes = await Scheme.find(filter).sort({ createdAt: -1 });
    res.json(schemes);
  } catch (err) {
    res.status(500).json({ message: "Server error", error: err.message });
  }
});

// ── GET /api/schemes/:id ──────────────────────────────────
router.get("/:id", async (req, res) => {
  try {
    const scheme = await Scheme.findById(req.params.id);
    if (!scheme) return res.status(404).json({ message: "Scheme not found" });
    res.json(scheme);
  } catch (err) {
    res.status(500).json({ message: "Server error", error: err.message });
  }
});

// ── POST /api/schemes ─────────────────────────────────────
// Admin only — add a new scheme
router.post("/", verifyAdmin, async (req, res) => {
  try {
    const scheme = await Scheme.create(req.body);
    res.status(201).json({ message: "Scheme created", scheme });
  } catch (err) {
    res.status(500).json({ message: "Server error", error: err.message });
  }
});

// ── PUT /api/schemes/:id ──────────────────────────────────
// Admin only — update scheme
router.put("/:id", verifyAdmin, async (req, res) => {
  try {
    const scheme = await Scheme.findByIdAndUpdate(req.params.id, req.body, {
      new: true, runValidators: true,
    });
    if (!scheme) return res.status(404).json({ message: "Scheme not found" });
    res.json({ message: "Scheme updated", scheme });
  } catch (err) {
    res.status(500).json({ message: "Server error", error: err.message });
  }
});

// ── DELETE /api/schemes/:id ───────────────────────────────
// Admin only — soft delete (set isActive = false)
router.delete("/:id", verifyAdmin, async (req, res) => {
  try {
    await Scheme.findByIdAndUpdate(req.params.id, { isActive: false });
    res.json({ message: "Scheme deactivated" });
  } catch (err) {
    res.status(500).json({ message: "Server error", error: err.message });
  }
});

module.exports = router;
