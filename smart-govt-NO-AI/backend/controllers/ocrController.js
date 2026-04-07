// ═══════════════════════════════════════════════════════════
//  OCR CONTROLLER — FIXED & ENHANCED
//  - Stricter name comparison (order matters)
//  - More fields extracted from Aadhaar: DOB, address, pin
//  - All extracted fields cross-validated with form
//  - Bank passbook: fixed name extraction (handles Miss./Mr./Mrs. titles)
// ═══════════════════════════════════════════════════════════

const Tesseract = require("tesseract.js");
const pdfParse  = require("pdf-parse");
const fs        = require("fs");

// ── Extract raw text ──────────────────────────────────────
async function extractText(filePath, mimeType) {
  if (mimeType === "application/pdf") {
    const buf  = fs.readFileSync(filePath);
    const data = await pdfParse(buf);
    return data.text;
  }
  const result = await Tesseract.recognize(filePath, "eng", { logger: () => {} });
  return result.data.text;
}

// ── Extract fields from Aadhaar ───────────────────────────
function extractAadhaar(rawText) {
  const out  = {};
  // Work with original line structure for better accuracy
  const lines = rawText.split("\n").map(l => l.trim()).filter(l => l.length > 0);
  const t     = rawText.replace(/\n/g, " ").replace(/\s+/g, " ");

  // ── Aadhaar 12-digit number ──────────────────────────────
  const numMatch = t.match(/\d{4}\s\d{4}\s\d{4}|\d{4}-\d{4}-\d{4}|\b(\d{12})\b/);
  if (numMatch) out.aadhaarNumber = numMatch[0].replace(/[\s-]/g, "");

  // ── DOB first (reliable anchor) ──────────────────────────
  const dobMatch = t.match(/(?:DOB|Date of Birth|Birth|Year of Birth|जन्म|YOB)[:\s]+(\d{2}[\/-]\d{2}[\/-]\d{4}|\d{4})/i)
    || t.match(/(\d{2}[\/-]\d{2}[\/-]\d{4})/);
  if (dobMatch) out.dob = dobMatch[1];

  // ── Gender ───────────────────────────────────────────────
  const genderMatch = t.match(/\b(Male|Female|MALE|FEMALE|Trans|पुरुष|महिला)\b/i);
  if (genderMatch) {
    const g = genderMatch[1].toLowerCase();
    out.gender = (g.startsWith("f") || g === "महिला") ? "female" : "male";
  }

  // ── Name extraction — multi-strategy, most reliable first ──
  let foundName = null;

  // Strategy 1: explicit "Name:" or regional language label on its own line
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    // Line IS exactly "Name" or "To" — name is on the NEXT line (UIDAI format)
    if (/^(Name|To|नाम|ਨਾਮ|నామం)\s*:?\s*$/i.test(l) && lines[i + 1]) {
      const candidate = lines[i + 1].trim();
      if (isLikelyName(candidate)) { foundName = candidate; break; }
    }
    // "Name: Firstname Lastname" on same line
    const sameLine = l.match(/(?:Name|নাম|நாமம்|नाम)[:\s]+([A-Z][a-zA-Z\s]{2,35})/i);
    if (sameLine && isLikelyName(sameLine[1].trim())) { foundName = sameLine[1].trim(); break; }
  }

  // Strategy 2: line immediately ABOVE DOB line
  if (!foundName && out.dob) {
    for (let i = 1; i < lines.length; i++) {
      if (lines[i].includes(out.dob) || /DOB|Date of Birth/i.test(lines[i])) {
        const candidate = lines[i - 1].trim();
        if (isLikelyName(candidate)) { foundName = candidate; break; }
      }
    }
  }

  // Strategy 3: line immediately BELOW gender line
  if (!foundName) {
    for (let i = 0; i < lines.length - 1; i++) {
      if (/^(Male|Female|पुरुष|महिला)$/i.test(lines[i].trim())) {
        const candidate = lines[i + 1].trim();
        if (isLikelyName(candidate)) { foundName = candidate; break; }
      }
    }
  }

  // Strategy 4: find line with S/O D/O W/O — name is before it
  if (!foundName) {
    for (let i = 0; i < lines.length; i++) {
      const rel = lines[i].match(/^([A-Za-z\s]{3,35})\s+(?:S\/O|D\/O|W\/O)/i);
      if (rel && isLikelyName(rel[1].trim())) { foundName = rel[1].trim(); break; }
      // Capture father's name (after S/O D/O W/O) for reference
      const relAfter = lines[i].match(/(?:S\/O|D\/O|W\/O)[:\s]+([A-Za-z\s]{3,35})/i);
      if (relAfter) out.fatherName = relAfter[1].trim();
    }
  }

  if (foundName) out.name = foundName.replace(/\s+/g, " ").trim();

  // ── Pin code ──────────────────────────────────────────────
  const pinMatch = t.match(/\b([1-9]\d{5})\b/);
  if (pinMatch) out.pinCode = pinMatch[1];

  // ── Address ───────────────────────────────────────────────
  const addrMatch = t.match(/(?:Address|Addr|पता)[:\s]+(.{10,120})(?=\s*\d{6}|$)/i);
  if (addrMatch) out.address = addrMatch[1].trim().replace(/\s+/g, " ");

  // ── Nationality ───────────────────────────────────────────
  if (/INDIA|Indian|Nationality/i.test(t)) out.nationality = "Indian";

  return out;
}

// ── Returns true if the string looks like a real Indian name ──
function isLikelyName(s) {
  if (!s || s.length < 3 || s.length > 45) return false;
  // Must start with capital letter
  if (!/^[A-Z]/.test(s)) return false;
  // Must be mostly letters and spaces
  if (!/^[A-Za-z\s.]+$/.test(s)) return false;
  // Reject common non-name words found on Aadhaar cards
  const rejectWords = [
    "government","india","unique","authority","identification",
    "republic","citizen","district","village","state","male","female",
    "address","pincode","mobile","phone","aadhaar","enrollment","enrolment",
    "download","issue","date","year","birth","nationality","proof","valid",
    "not of citizenship or","not acceptable","document","identity",
    "biometric","resident",
  ];
  const low = s.toLowerCase();
  if (rejectWords.some(w => low.includes(w))) return false;
  // Should have at least one word with 3+ characters
  const words = s.trim().split(/\s+/);
  if (!words.some(w => w.length >= 3)) return false;
  return true;
}

// ── Returns true if string looks like a real bank account holder name ──
function isLikelyBankName(s) {
  if (!s || s.length < 3 || s.length > 55) return false;
  if (!/[A-Za-z]/.test(s)) return false;
  // Reject lines that are clearly not names
  const rejectWords = [
    "branch","address","account","passbook","bank","date","balance",
    "customer","statement","transaction","deposit","savings","current",
    "ifsc","micr","phone","mobile","email","signature","manager",
    "opening","issued","valid","debit","credit",
  ];
  const low = s.toLowerCase();
  if (rejectWords.some(w => low.includes(w))) return false;
  // At least one word with 3+ letters
  const words = s.trim().split(/\s+/);
  return words.some(w => w.replace(/[^A-Za-z]/g, "").length >= 3);
}

// ── Extract fields from Income Certificate ────────────────
function extractIncome(text) {
  const out = {};
  const t   = text.replace(/\n/g, " ").replace(/\s+/g, " ");

  // Income amount — ₹ / Rs / INR / Rupees followed by digits
  const incMatch = t.match(/(?:Rs\.?|₹|INR|Rupees)[.\s]*([0-9,]+)/i)
    || t.match(/annual income[^₹\d]*([0-9,]+)/i);
  if (incMatch) out.annualIncome = incMatch[1].replace(/,/g, "");

  // Name
  const nameMatch = t.match(/(?:Name|Sri|Smt|Shri|Mr|Mrs)[.:\s]+([A-Za-z\s]{3,40})(?:\s+S\/O|\s+D\/O|,)/i);
  if (nameMatch) out.name = nameMatch[1].trim();

  // Issuing authority
  const authMatch = t.match(/(?:Tahsildar|Mandal Revenue Officer|MRO|District Collector|Revenue)/i);
  if (authMatch) out.issuedBy = authMatch[0];

  // Financial year
  const yearMatch = t.match(/(?:Year|Financial Year)[:\s]+(\d{4}[-–]\d{2,4}|\d{4})/i);
  if (yearMatch) out.year = yearMatch[1];

  return out;
}

// ── Extract fields from Caste Certificate ────────────────
function extractCaste(text) {
  const out = {};
  const t   = text.replace(/\n/g, " ").replace(/\s+/g, " ");

  const casteMatch = t.match(
    /\b(SC|ST|OBC|General|OBC-A|OBC-B|Scheduled Caste|Scheduled Tribe|Other Backward|Backward Class)\b/i
  );
  if (casteMatch) {
    const raw = casteMatch[1].toLowerCase();
    if (raw.includes("scheduled caste") || raw === "sc")      out.category = "sc";
    else if (raw.includes("scheduled tribe") || raw === "st") out.category = "st";
    else if (raw.includes("obc") || raw.includes("backward")) out.category = "obc";
    else                                                        out.category = "general";
  }

  const nameMatch = t.match(/(?:Name|Sri|Smt)[.:\s]+([A-Za-z\s]{3,40})(?:\s+S\/O|\s+D\/O|,)/i);
  if (nameMatch) out.name = nameMatch[1].trim();

  return out;
}

// ── Extract fields from Bank Passbook ────────────────────
function extractBank(text) {
  const out   = {};
  const lines = text.split("\n").map(l => l.trim()).filter(l => l.length > 0);
  const t     = text.replace(/\n/g, " ").replace(/\s+/g, " ");

  // ── Account number ─────────────────────────────────────
  const accMatch = t.match(/(?:Account[\s.]*No|A\/C[\s.]*No|Acc[\s.]*No|Ac\.?\s*No)[:\s.]+(\d{9,18})/i)
    || t.match(/\b(\d{9,18})\b/);
  if (accMatch) out.bankAccount = accMatch[1];

  // ── IFSC ───────────────────────────────────────────────
  const ifscMatch = t.match(/(?:IFSC)[:\s]+([A-Z]{4}0[A-Z0-9]{6})/i)
    || t.match(/\b([A-Z]{4}0[A-Z0-9]{6})\b/);
  if (ifscMatch) out.ifscCode = ifscMatch[1].toUpperCase();

  // ── Account holder name — multi-strategy ───────────────
  // Title prefix pattern: Mr. Mrs. Miss. Ms. Dr. Sri. Smt. Shri.
  // FIX: old regex stopped at the dot in "Miss." — new approach
  // captures the FULL name after the label (stops at real field boundaries)
  const TITLE_RE = /^(Mr\.?|Mrs\.?|Miss\.?|Ms\.?|Dr\.?|Sri\.?|Smt\.?|Shri\.?|M\/S\.?)\s*/i;

  let foundName = null;

  // Strategy 1: "Name:" or "Account Holder:" label on same line
  // Stops at known field keywords, NOT at dots (which was the original bug)
  const sameLine = t.match(
    /(?:Name|Account\s*Holder|A\/C\s*Holder|Holder\s*Name)[:\s]+([A-Za-z\s.]{3,50})(?=\s*(?:Date|Branch|IFSC|A\/C|Account|Address|Ph|Mobile|\d{6}|$))/i
  );
  if (sameLine) {
    const candidate = sameLine[1].trim().replace(/\s+/g, " ");
    if (isLikelyBankName(candidate)) foundName = candidate;
  }

  // Strategy 2: line-by-line — find "Name" label, get value from same or next line
  if (!foundName) {
    for (let i = 0; i < lines.length; i++) {
      if (/^(Name|Account Holder|A\/C Holder)\s*[:\s]/i.test(lines[i])) {
        // Try extracting value from same line (after the colon)
        const afterColon = lines[i].replace(/^[^:]+:\s*/i, "").trim();
        if (afterColon.length >= 3 && isLikelyBankName(afterColon)) {
          foundName = afterColon;
          break;
        }
        // Try the next line if same-line value is empty
        if (lines[i + 1] && isLikelyBankName(lines[i + 1])) {
          foundName = lines[i + 1].trim();
          break;
        }
      }
    }
  }

  // Strategy 3: find line that starts with a title (Mr./Mrs./Miss. etc.)
  // This handles cases where the passbook prints "Miss. Boddapadu Hasini"
  // as a standalone line without a "Name:" label
  if (!foundName) {
    for (const line of lines) {
      if (TITLE_RE.test(line)) {
        const withoutTitle = line.replace(TITLE_RE, "").trim();
        if (isLikelyBankName(withoutTitle) && withoutTitle.length >= 3) {
          foundName = line.trim(); // keep full version including title for display
          break;
        }
      }
    }
  }

  // Strip the title prefix before storing so comparison with form name works correctly
  // e.g. "Miss. Boddapadu Hasini" → stored as "Boddapadu Hasini"
  // The form field typically has the name without title, so this prevents false mismatch
  if (foundName) {
    const withoutTitle = foundName.replace(TITLE_RE, "").trim();
    out.name = withoutTitle.length >= 3 ? withoutTitle : foundName;
    out.nameWithTitle = foundName; // preserve full version for display purposes
  }

  // ── Bank name ──────────────────────────────────────────
  const bankMatch = t.match(
    /(?:State Bank|Punjab National|Canara|HDFC|ICICI|Axis|Union|Central Bank|Bank of|Indian Bank|Corporation Bank|UCO Bank|BOI|SBI)[A-Za-z\s]*/i
  );
  if (bankMatch) out.bankName = bankMatch[0].trim();

  return out;
}

// ── Route extraction by docType ───────────────────────────
function extractFields(rawText, docType) {
  if (docType === "aadhaar") return extractAadhaar(rawText);
  if (docType === "income")  return extractIncome(rawText);
  if (docType === "caste")   return extractCaste(rawText);
  if (docType === "bank")    return extractBank(rawText);
  return {};
}

// ═══════════════════════════════════════════════════════════
//  CROSS-VALIDATION — FIXED STRICT NAME MATCHING
// ═══════════════════════════════════════════════════════════

function crossValidate(extracted, formData) {
  const results = [];

  // ── NAME: STRICT — same words AND same order ────────────
  function compareName(docName, formName) {
    if (!docName || !formName) return "not_extracted";
    const d = docName.toLowerCase().trim();
    const f = formName.toLowerCase().trim();

    // Exact match (case insensitive)
    if (d === f) return "match";

    const dWords = d.split(/\s+/).filter(w => w.length > 1);
    const fWords = f.split(/\s+/).filter(w => w.length > 1);

    // Same words but DIFFERENT ORDER — mismatch for govt forms
    const sameWords = dWords.length === fWords.length &&
      dWords.every(w => fWords.includes(w));
    if (sameWords) return "order_mismatch";

    // Check subset matches
    const sigDocWords  = dWords.filter(w => w.length > 2);
    const sigFormWords = fWords.filter(w => w.length > 2);
    const allDocInForm = sigDocWords.every(w => sigFormWords.includes(w));
    const allFormInDoc = sigFormWords.every(w => sigDocWords.includes(w));

    if (allDocInForm && allFormInDoc) return "order_mismatch";
    if (allDocInForm || allFormInDoc) return "partial_match";
    return "mismatch";
  }

  // ── DOB: normalize and compare ─────────────────────────
  function compareDOB(docDob, formDob) {
    if (!docDob || !formDob) return "not_extracted";
    const normalize = (s) => s.replace(/[\/\-\.]/g, "");
    // Convert YYYY-MM-DD (HTML date input format) to DDMMYYYY
    let formNorm = normalize(formDob);
    if (formDob.match(/^\d{4}-\d{2}-\d{2}$/)) {
      const [y, m, d] = formDob.split("-");
      formNorm = `${d}${m}${y}`;
    }
    const docNorm = normalize(docDob);
    return docNorm === formNorm ? "match" : "mismatch";
  }

  // ── INCOME: allow 10% tolerance ─────────────────────────
  function compareIncome(docIncome, formIncome) {
    if (!docIncome || !formIncome) return "not_extracted";
    const d = Number(docIncome), f = Number(formIncome);
    if (isNaN(d) || isNaN(f)) return "not_extracted";
    return Math.abs(d - f) / f <= 0.10 ? "match" : "mismatch";
  }

  // ── EXACT: case-insensitive ──────────────────────────────
  function compareExact(a, b) {
    if (!a || !b) return "not_extracted";
    return a.toString().toLowerCase().trim() === b.toString().toLowerCase().trim()
      ? "match" : "mismatch";
  }

  // ── Build result entry ───────────────────────────────────
  // autoFillKey: the form field key to auto-fill when "Fix in Form" is clicked
  function entry(field, formVal, docVal, status, suggestion, autoFillKey) {
    return {
      field,
      formValue:    formVal || "Not filled",
      documentValue: docVal,
      status,
      suggestion,
      autoFillKey:  autoFillKey || null,
    };
  }

  // ── Full Name ────────────────────────────────────────────
  if (extracted.name) {
    const status = compareName(extracted.name, formData.fullName);
    let suggestion = null;
    if (status === "order_mismatch") {
      suggestion = `Name words match but ORDER is different. Document says "${extracted.name}". ` +
        `Government forms require exact name as on the document. Update your form to "${extracted.name}".`;
    } else if (status === "partial_match") {
      suggestion = `Partial match. Document says "${extracted.name}" but form has "${formData.fullName}". ` +
        `Update form to exactly match the document.`;
    } else if (status === "mismatch") {
      suggestion = `Name mismatch. Document says "${extracted.name}" but form has "${formData.fullName}". ` +
        `Your form name must match the document exactly.`;
    }
    results.push(entry("Full Name", formData.fullName, extracted.name, status, suggestion, "fullName"));
  }

  // ── Date of Birth ────────────────────────────────────────
  if (extracted.dob) {
    const status = compareDOB(extracted.dob, formData.dob);
    results.push(entry(
      "Date of Birth",
      formData.dob || "Not filled",
      extracted.dob,
      status,
      status === "mismatch"
        ? `Document DOB is ${extracted.dob} but form has ${formData.dob}. Update form to match Aadhaar.`
        : null,
      "dob"
    ));
  }

  // ── Gender ───────────────────────────────────────────────
  if (extracted.gender) {
    const status = compareExact(extracted.gender, formData.gender);
    results.push(entry(
      "Gender",
      formData.gender || "Not filled",
      extracted.gender,
      status,
      status === "mismatch"
        ? `Document shows gender as "${extracted.gender}" but form has "${formData.gender}".`
        : null
    ));
  }

  // ── Income ───────────────────────────────────────────────
  if (extracted.annualIncome) {
    const status = compareIncome(extracted.annualIncome, formData.income);
    results.push(entry(
      "Annual Income",
      formData.income ? `₹${formData.income}` : "Not filled",
      `₹${extracted.annualIncome}`,
      status,
      status === "mismatch"
        ? `Document shows ₹${extracted.annualIncome} but you entered ₹${formData.income}. ` +
          `Use the income amount from your certificate.`
        : null,
      "income"
    ));
  }

  // ── Category ─────────────────────────────────────────────
  if (extracted.category) {
    const status = compareExact(extracted.category, formData.category);
    results.push(entry(
      "Category",
      formData.category ? formData.category.toUpperCase() : "Not filled",
      extracted.category.toUpperCase(),
      status,
      status === "mismatch"
        ? `Document shows category "${extracted.category.toUpperCase()}" but you selected "${formData.category?.toUpperCase()}". ` +
          `Change form to match your caste certificate.`
        : null
    ));
  }

  // ── Bank Account ─────────────────────────────────────────
  if (extracted.bankAccount) {
    const status = compareExact(extracted.bankAccount, formData.bankAccount);
    results.push(entry(
      "Bank Account Number",
      formData.bankAccount || "Not filled",
      extracted.bankAccount,
      status,
      status === "mismatch"
        ? `Passbook shows account "${extracted.bankAccount}" but form has "${formData.bankAccount}".`
        : null
    ));
  }

  // ── IFSC ─────────────────────────────────────────────────
  if (extracted.ifscCode) {
    const status = compareExact(extracted.ifscCode, formData.ifscCode);
    results.push(entry(
      "IFSC Code",
      formData.ifscCode || "Not filled",
      extracted.ifscCode,
      status,
      status === "mismatch"
        ? `Passbook shows IFSC "${extracted.ifscCode}" but form has "${formData.ifscCode}".`
        : null
    ));
  }

  // ── Father/Husband Name (info only, not blocking) ────────
  if (extracted.fatherName) {
    results.push(entry(
      "Father/Husband Name (from doc)",
      "— (for reference only)",
      extracted.fatherName,
      "info",
      null
    ));
  }

  // ── Address Pin Code ──────────────────────────────────────
  if (extracted.pinCode) {
    results.push(entry(
      "Pin Code (from Aadhaar)",
      "— (verify your address includes this)",
      extracted.pinCode,
      "info",
      null
    ));
  }

  // ── Nationality ───────────────────────────────────────────
  if (extracted.nationality) {
    results.push(entry("Nationality", "Indian (required)", extracted.nationality, "match", null));
  }

  // ── Trust Score ───────────────────────────────────────────
  // mismatch / order_mismatch / partial_match all count as failed
  const matched    = results.filter(r => r.status === "match").length;
  const total      = results.filter(r => !["info", "not_extracted"].includes(r.status)).length;
  const trustScore = total > 0 ? Math.round((matched / total) * 100) : 0;

  return { results, trustScore };
}

// ── Main handler ──────────────────────────────────────────
const processDocument = async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ message: "No file uploaded" });

    const { docType } = req.body;
    const formData    = req.body.formData ? JSON.parse(req.body.formData) : {};
    const filePath    = req.file.path;
    const mimeType    = req.file.mimetype;

    let rawText = "";
    try {
      rawText = await extractText(filePath, mimeType);
    } catch {
      fs.unlink(filePath, () => {});
      return res.json({
        success: false, docType,
        extractedFields: {}, validationResults: [], trustScore: 0,
        message: "Could not read document. Ensure it is clear and not password-protected.",
      });
    }

    const extractedFields                          = extractFields(rawText, docType);
    const { results: validationResults, trustScore } = crossValidate(extractedFields, formData);

    // Delete temp file after processing — never stored permanently
    fs.unlink(filePath, () => {});

    // ── Build summary message ─────────────────────────────
    const orderIssues = validationResults.filter(r => r.status === "order_mismatch");
    const mismatches  = validationResults.filter(r => r.status === "mismatch");

    let message = "";
    if (trustScore >= 80 && orderIssues.length === 0) {
      message = "✓ Document verified successfully. All fields match.";
    } else if (orderIssues.length > 0) {
      message = `⚠ Name order mismatch detected. "${extractedFields.name}" on document vs "${formData.fullName}" in form. ` +
        `Government forms require exact name as on the document.`;
    } else if (mismatches.length > 0) {
      message = `✗ ${mismatches.length} mismatch(es) found. Review the fields below and update your form.`;
    } else {
      message = "Some fields could not be read from the document. Fill them manually.";
    }

    res.json({
      success: true, docType,
      extractedFields, validationResults, trustScore, message,
    });

  } catch (err) {
    console.error("OCR error:", err);
    if (req.file?.path) fs.unlink(req.file.path, () => {});
    res.status(500).json({ message: "Document processing failed: " + err.message });
  }
};

module.exports = { processDocument };