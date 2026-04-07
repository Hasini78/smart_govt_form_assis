const express = require("express");
const router  = express.Router();
const { verifyToken }    = require("../middleware/authMiddleware");
const upload             = require("../middleware/uploadMiddleware");
const { processDocument }= require("../controllers/ocrController");

// POST /api/document/upload
// Upload a document — OCR reads it — cross-validate with form data
router.post("/upload", verifyToken, upload.single("document"), processDocument);

module.exports = router;
