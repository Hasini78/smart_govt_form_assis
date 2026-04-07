const express = require("express");
const router  = express.Router();
const Scheme  = require("../models/Scheme");
const { verifyToken } = require("../middleware/authMiddleware");

// ── GET /api/guidance/:schemeId ───────────────────────────
// Returns step-by-step submission guide + document checklist for a scheme
router.get("/:schemeId", verifyToken, async (req, res) => {
  try {
    const scheme = await Scheme.findById(req.params.schemeId);
    if (!scheme) return res.status(404).json({ message: "Scheme not found" });

    const guide = {
      schemeName:  scheme.schemeName,
      department:  scheme.department,
      benefits:    scheme.benefits,
      lastDate:    scheme.lastDateToApply,

      // Step-by-step guidance
      steps: [
        {
          step: 1,
          title: "Check Eligibility",
          description: "Verify you meet the age, income, category, and state requirements of this scheme.",
          tips: [
            "Your age must be within the specified range",
            "Your annual income must be within the prescribed limit",
            "Ensure your caste certificate matches the allowed categories",
          ],
        },
        {
          step: 2,
          title: "Gather Required Documents",
          description: "Collect all original and photocopies of required documents before starting the application.",
          documents: scheme.requiredDocuments,
          tips: [
            "Scan documents in PDF or JPEG format (max 2MB each)",
            "Ensure all documents are valid and not expired",
            "Name on all documents must match exactly",
          ],
        },
        {
          step: 3,
          title: "Fill the Application Form",
          description: "Complete all sections of the form accurately. Incorrect information may lead to rejection.",
          tips: [
            "Enter your name exactly as it appears on Aadhaar",
            "Double-check your bank account number and IFSC code",
            "Fill your permanent address (not temporary)",
          ],
        },
        {
          step: 4,
          title: "Upload Documents",
          description: "Upload scanned copies of all required documents in the prescribed format.",
          tips: [
            "Accepted formats: PDF, JPG, PNG",
            "Maximum file size: 2MB per document",
            "Documents must be clearly readable",
          ],
        },
        {
          step: 5,
          title: "Review & Submit",
          description: "Review all details one final time. Once submitted, major changes cannot be made.",
          tips: [
            "Check your readiness score — aim for 80+",
            "Resolve all errors shown in the validation report",
            "Save your Application ID after submission for tracking",
          ],
        },
        {
          step: 6,
          title: "Track Your Application",
          description: "After submission, track the status in your dashboard.",
          tips: [
            "Check status: Draft → Submitted → Under Review → Approved/Rejected",
            "You will be notified if additional documents are requested",
            "Approved benefits are typically credited within 30 working days",
          ],
        },
      ],

      // Document checklist
      documentChecklist: scheme.requiredDocuments.map((doc) => ({
        document: doc,
        description: getDocumentDescription(doc),
        required: true,
        tips: getDocumentTips(doc),
      })),

      faq: getFAQ(scheme),
    };

    res.json(guide);
  } catch (err) {
    res.status(500).json({ message: "Server error", error: err.message });
  }
});

// ── GET /api/guidance/general/tips ───────────────────────
// General tips (no auth needed)
router.get("/general/tips", (req, res) => {
  res.json({
    generalTips: [
      "Apply early — don't wait for the last date",
      "Keep digital copies of all your documents",
      "One Aadhaar card can only be linked to one application per scheme",
      "Ensure your mobile number is linked to Aadhaar for OTP verification",
      "Bank account should be in your own name",
    ],
    commonMistakes: [
      "Name mismatch between Aadhaar and other documents",
      "Expired income or caste certificates",
      "Wrong IFSC code causing payment failure",
      "Incomplete address details",
      "Uploading blurry or illegible scans",
    ],
  });
});

// ── Helpers ───────────────────────────────────────────────
function getDocumentDescription(doc) {
  const desc = {
    "Aadhaar Card":       "Government-issued 12-digit unique identity card",
    "Income Certificate": "Certificate issued by Tahsildar/Revenue Officer showing annual income",
    "Caste Certificate":  "Certificate issued by concerned authority confirming caste/category",
    "Domicile Certificate": "Proof of residence in the state",
    "Bank Passbook":      "First page of bank passbook showing account number and IFSC",
    "Passport Photo":     "Recent passport-sized photograph (white background)",
    "PAN Card":           "Permanent Account Number card for income tax purposes",
    "Ration Card":        "Government-issued ration card as address/family proof",
  };
  return desc[doc] || "Official government document as required by the scheme";
}

function getDocumentTips(doc) {
  const tips = {
    "Aadhaar Card":       ["Ensure Aadhaar is linked to mobile number", "Both sides of Aadhaar are required"],
    "Income Certificate": ["Must be issued in current financial year", "Issued by Tahsildar or above"],
    "Caste Certificate":  ["Must be issued by the Revenue Department", "Should not be more than 1 year old"],
    "Bank Passbook":      ["Account should be in applicant's name", "Verify IFSC code on RBI website"],
  };
  return tips[doc] || ["Ensure document is valid and not expired", "Self-attest all photocopies"];
}

function getFAQ(scheme) {
  return [
    {
      question: "Can I apply for multiple schemes?",
      answer:   "Yes, you can apply for multiple schemes if you meet the eligibility criteria for each.",
    },
    {
      question: "What happens after I submit?",
      answer:   "Your application goes to the department for review. You can track the status in your dashboard.",
    },
    {
      question: `What is the last date to apply for ${scheme.schemeName}?`,
      answer:   scheme.lastDateToApply
        ? `The last date is ${new Date(scheme.lastDateToApply).toLocaleDateString("en-IN")}.`
        : "No specific deadline. Apply as early as possible.",
    },
    {
      question: "My application was rejected. What can I do?",
      answer:   "Check the rejection reason in your dashboard. You may correct the issues and re-apply if you're eligible.",
    },
  ];
}

module.exports = router;
