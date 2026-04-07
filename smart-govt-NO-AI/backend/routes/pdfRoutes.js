const express     = require("express");
const router      = express.Router();
const PDFDocument = require("pdfkit");
const Application = require("../models/Application");
const { verifyToken } = require("../middleware/authMiddleware");

// ── GET /api/pdf/:applicationId ───────────────────────────
router.get("/:applicationId", verifyToken, async (req, res) => {
  try {
    const application = await Application.findById(req.params.applicationId)
      .populate("schemeId", "schemeName department requiredDocuments benefits formFields eligibilityCriteria")
      .populate("userId",   "name email phone");

    if (!application) return res.status(404).json({ message: "Application not found" });

    if (req.user.role === "citizen" && String(application.userId._id) !== req.user.id)
      return res.status(403).json({ message: "Access denied" });

    const scheme = application.schemeId;
    const user   = application.userId;
    const form   = application.formData || {};

    // ── Build PDF ─────────────────────────────────────────
    const doc = new PDFDocument({ margin: 50, size: "A4" });

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="Application_${application._id}.pdf"`);
    doc.pipe(res);

    // Helpers
    const drawLine = (color = "#CCCCCC", width = 1) =>
      doc.moveTo(50, doc.y).lineTo(545, doc.y).strokeColor(color).lineWidth(width).stroke().moveDown(0.3);

    const sectionHeader = (title) => {
      doc.moveDown(0.4)
        .fontSize(11).font("Helvetica-Bold").fillColor("#1A237E").text(title)
        .moveDown(0.2).font("Helvetica").fillColor("black").fontSize(10);
      drawLine("#1A237E", 0.5);
    };

    const labelValue = (label, value, color = "black") => {
      if (!value || value === "") return; // Skip empty fields in PDF
      doc.font("Helvetica-Bold").fontSize(9).fillColor("#555555")
        .text(`${label}: `, { continued: true })
        .font("Helvetica").fillColor(color)
        .text(String(value) || "—");
    };

    // ── HEADER ─────────────────────────────────────────────
    doc.fontSize(15).font("Helvetica-Bold").fillColor("#1A237E")
      .text("SMART GOVERNMENT FORM ASSISTANCE SYSTEM", { align:"center" })
      .moveDown(0.2)
      .fontSize(11).text("APPLICATION SUMMARY — FOR GOVERNMENT PORTAL SUBMISSION", { align:"center" })
      .moveDown(0.3);

    drawLine("#1A237E", 2);

    doc.fontSize(9).font("Helvetica").fillColor("#666666")
      .text(`Application ID: ${application._id}`, { continued: true })
      .text(`  |  Date: ${new Date(application.createdAt || Date.now()).toLocaleDateString("en-IN")}`,  { align:"right" });

    doc.moveDown(0.5);

    // ── SCHEME DETAILS ──────────────────────────────────────
    sectionHeader("SCHEME DETAILS");
    labelValue("Scheme Name",  scheme?.schemeName);
    labelValue("Department",   scheme?.department);
    labelValue("Benefits",     scheme?.benefits);
    labelValue("Status",       application.status?.toUpperCase().replace("_"," "));
    labelValue("Readiness Score", `${application.readinessScore || 0} / 100`);
    labelValue("Eligibility",  application.isEligible ? "ELIGIBLE ✓" : "NOT ELIGIBLE ✗",
      application.isEligible ? "#2E7D32" : "#C62828");

    doc.moveDown(0.5);

    // ── SCHEME-SPECIFIC FORM DATA ───────────────────────────
    // Group fields by section (from scheme's formFields definition)
    const formFields = scheme?.formFields || [];
    const sections = {};
    formFields.forEach(f => {
      if (!sections[f.section]) sections[f.section] = [];
      sections[f.section].push(f);
    });

    // If formFields defined, render by section
    if (Object.keys(sections).length > 0) {
      Object.entries(sections).forEach(([sectionName, fields]) => {
        const relevantFields = fields.filter(f => form[f.key] && String(form[f.key]).trim() !== "");
        if (relevantFields.length === 0) return;

        sectionHeader(sectionName.toUpperCase());
        relevantFields.forEach(f => {
          let displayValue = form[f.key];
          // Format income values
          if (f.key === "income" && displayValue) {
            displayValue = `₹${Number(displayValue).toLocaleString("en-IN")}`;
          }
          labelValue(f.label, displayValue);
        });
        doc.moveDown(0.3);
      });
    } else {
      // Fallback: render all non-empty form fields
      sectionHeader("APPLICANT DETAILS");
      const fieldLabels = {
        fullName:"Full Name", dob:"Date of Birth", gender:"Gender", phone:"Phone",
        address:"Address", state:"State", income:"Annual Income", category:"Category",
        bankAccount:"Bank Account", ifscCode:"IFSC Code", bankName:"Bank Name",
      };
      Object.entries(fieldLabels).forEach(([key, label]) => {
        if (form[key]) labelValue(label, key === "income" ? `₹${Number(form[key]).toLocaleString("en-IN")}` : form[key]);
      });
    }

    doc.moveDown(0.5);

    // ── DOCUMENTS CHECKLIST ─────────────────────────────────
    sectionHeader("REQUIRED DOCUMENTS");
    const requiredDocs  = scheme?.requiredDocuments || [];
    const submittedDocs = form.documentsProvided || [];

    requiredDocs.forEach(docName => {
      const submitted = submittedDocs.includes(docName);
      doc.fontSize(10)
        .font(submitted ? "Helvetica" : "Helvetica-Oblique")
        .fillColor(submitted ? "#2E7D32" : "#C62828")
        .text(`  ${submitted ? "[✔]" : "[ ]"}  ${docName}  —  ${submitted ? "Submitted" : "NOT SUBMITTED"}`);
    });

    doc.moveDown(0.5);

    // ── ISSUES TO RESOLVE ───────────────────────────────────
    if (application.validationErrors?.length > 0) {
      sectionHeader("ISSUES / CORRECTIONS NEEDED");
      doc.fontSize(9).fillColor("#555555")
        .text("Please resolve these issues when filling the actual government portal form:", { italic:true });
      doc.moveDown(0.3);
      application.validationErrors.forEach((err, i) => {
        doc.fontSize(9.5).fillColor("#C62828").text(`  ${i + 1}. ${err}`);
      });
      doc.moveDown(0.5);
    }

    // ── ADMIN REMARKS ───────────────────────────────────────
    if (application.adminRemarks) {
      sectionHeader("REVIEW REMARKS FROM ADMIN");
      doc.fontSize(10).fillColor("#333333").text(application.adminRemarks);
      doc.moveDown(0.5);
    }

    // ── GUIDANCE FOR ONLINE PORTAL ──────────────────────────
    drawLine("#1A237E", 1);
    doc.moveDown(0.3);
    doc.fontSize(10).font("Helvetica-Bold").fillColor("#1A237E").text("HOW TO USE THIS DOCUMENT:");
    doc.font("Helvetica").fontSize(9).fillColor("#444444").text(
      "This document contains all the information you need to fill the actual government portal. " +
      "Open the official government website for this scheme and enter the details exactly as shown above. " +
      "Use the same name, bank details, and Aadhaar number as shown in this document.",
      { align: "justify" }
    );

    doc.moveDown(0.5);

    // ── DECLARATION ─────────────────────────────────────────
    sectionHeader("DECLARATION");
    doc.fontSize(9).font("Helvetica").fillColor("#333333")
      .text(
        `I, ${form.fullName || user.name}, hereby declare that all the information provided above is true and ` +
        `correct to the best of my knowledge. I understand that providing false information may result ` +
        `in rejection of this application and legal action as per applicable laws.`,
        { align: "justify" }
      );

    doc.moveDown(2);
    doc.font("Helvetica-Bold").fontSize(9).fillColor("#333333")
      .text("Signature of Applicant: ____________________________", { continued: true })
      .text(`   Date: ${new Date().toLocaleDateString("en-IN")}`, { align:"right" });

    doc.moveDown(0.5);
    doc.font("Helvetica").text(`Name: ${form.fullName || user.name}`);
    if (form.aadhaarNo) doc.text(`Aadhaar No: ${form.aadhaarNo}`);

    // ── FOOTER ─────────────────────────────────────────────
    doc.moveDown(2);
    drawLine("#AAAAAA", 0.5);
    doc.fontSize(8).fillColor("#888888")
      .text(
        "This is a system-generated document by Smart Government Form Assistance System. " +
        "Use the information above to fill in the official government portal. " +
        "This document itself is NOT the official application.",
        { align: "center" }
      );

    doc.end();

  } catch (err) {
    console.error("PDF Error:", err);
    if (!res.headersSent) res.status(500).json({ message: "PDF generation failed: " + err.message });
  }
});

module.exports = router;
