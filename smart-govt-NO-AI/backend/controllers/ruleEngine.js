// ═══════════════════════════════════════════════════════════
//  MEMBER 3 — VALIDATION & READINESS ENGINE
//  controllers/ruleEngine.js
//  UPDATED: Age now calculated from form DOB field + profile age
// ═══════════════════════════════════════════════════════════

function checkEligibility(user, scheme, formData) {
  const errors   = [];
  const warnings = [];
  const passedRules = [];

  let score = 100;

  const rules = scheme?.eligibilityCriteria || {};
  const fd    = formData || {};

  score = runAgeRules(user, fd, rules, errors, passedRules, score);
  score = runIncomeRules(user, fd, rules, errors, warnings, passedRules, score);
  score = runCategoryRules(user, fd, rules, errors, passedRules, score);
  score = runStateRules(user, fd, rules, errors, passedRules, score);
  score = runGenderRules(fd, rules, errors, passedRules, score);
  score = runFormCompletenessRules(fd, errors, warnings, passedRules, score);
  score = runDocumentRules(fd, scheme, errors, warnings, passedRules, score);

  score = Math.max(0, Math.min(100, score));

  const blockingErrors = errors.filter(isBlockingError);
  const isEligible     = blockingErrors.length === 0;

  return {
    isEligible,
    readinessScore: score,
    errors,
    warnings,
    passedRules,
    blockingErrorCount: blockingErrors.length,
    fixableErrorCount:  errors.length - blockingErrors.length,
  };
}

// ─────────────────────────────────────────────────────────────
//  RULE 1: AGE  — FIXED to calculate from form DOB
// ─────────────────────────────────────────────────────────────
function runAgeRules(user, fd, rules, errors, passedRules, score) {
  if (!rules.minAge && !rules.maxAge) {
    passedRules.push("No age restriction for this scheme");
    return score;
  }

  let age = null;
  let ageSource = "";

  // Priority 1: Calculate from form DOB field (most accurate)
  if (fd.dob && fd.dob.trim() !== "") {
    const dob = new Date(fd.dob);
    if (!isNaN(dob.getTime())) {
      const today = new Date();
      age = today.getFullYear() - dob.getFullYear();
      const m = today.getMonth() - dob.getMonth();
      if (m < 0 || (m === 0 && today.getDate() < dob.getDate())) age--;
      ageSource = "date of birth entered";

      // Sanity check — invalid DOB
      if (age < 0 || age > 120) {
        errors.push("FORM: Date of Birth is invalid. Please enter a correct date.");
        return score - 15;
      }
    }
  }

  // Priority 2: Use age from user profile as fallback
  if (age === null && user?.age) {
    age = Number(user.age);
    ageSource = "your profile";
  }

  if (age === null) {
    errors.push(
      `AGE: Please enter your Date of Birth. This scheme requires age ${rules.minAge || 0}–${rules.maxAge || "no limit"} years.`
    );
    return score - 15;
  }

  if (rules.minAge && age < rules.minAge) {
    errors.push(
      `AGE: Your age is ${age} years (from ${ageSource}). ` +
      `Minimum age required is ${rules.minAge} years. ` +
      `You are ${rules.minAge - age} year(s) short.`
    );
    return score - 25;
  }

  if (rules.maxAge && age > rules.maxAge) {
    errors.push(
      `AGE: Your age is ${age} years (from ${ageSource}). ` +
      `Maximum age allowed is ${rules.maxAge} years. ` +
      `You exceed the limit by ${age - rules.maxAge} year(s).`
    );
    return score - 25;
  }

  passedRules.push(
    `Age check passed: ${age} years (required: ${rules.minAge || 0}–${rules.maxAge || "∞"})`
  );
  return score;
}

// ─────────────────────────────────────────────────────────────
//  RULE 2: INCOME
// ─────────────────────────────────────────────────────────────
function runIncomeRules(user, fd, rules, errors, warnings, passedRules, score) {
  if (!rules.maxIncome) {
    passedRules.push("No income restriction for this scheme");
    return score;
  }

  const income = Number(fd.income) || Number(user?.income) || null;

  if (!income) {
    errors.push(
      `INCOME: Annual income not provided. This scheme requires income below ₹${formatINR(rules.maxIncome)}.`
    );
    return score - 15;
  }

  if (income > rules.maxIncome) {
    errors.push(
      `INCOME: Your annual income ₹${formatINR(income)} exceeds the scheme limit of ₹${formatINR(rules.maxIncome)}. ` +
      `You exceed by ₹${formatINR(income - rules.maxIncome)}.`
    );
    return score - 30;
  }

  if (income > rules.maxIncome * 0.9) {
    warnings.push(
      `Your income ₹${formatINR(income)} is close to the limit ₹${formatINR(rules.maxIncome)}. ` +
      `Ensure your income certificate is current.`
    );
  }

  passedRules.push(`Income check passed: ₹${formatINR(income)} (limit: ₹${formatINR(rules.maxIncome)})`);
  return score;
}

// ─────────────────────────────────────────────────────────────
//  RULE 3: CATEGORY
// ─────────────────────────────────────────────────────────────
function runCategoryRules(user, fd, rules, errors, passedRules, score) {
  const allowedCats = rules.allowedCategories || [];
  if (allowedCats.length === 0) {
    passedRules.push("Open to all categories");
    return score;
  }

  const userCategory = (fd.category || user?.category || "").toLowerCase().trim();

  if (!userCategory) {
    errors.push(
      `CATEGORY: This scheme is for ${allowedCats.join(", ").toUpperCase()} applicants. Please select your category.`
    );
    return score - 20;
  }

  if (!allowedCats.map(c => c.toLowerCase()).includes(userCategory)) {
    errors.push(
      `CATEGORY: This scheme is only for ${allowedCats.join(", ").toUpperCase()} applicants. ` +
      `Your category: ${userCategory.toUpperCase()} — you do not qualify.`
    );
    return score - 30;
  }

  passedRules.push(`Category check passed: ${userCategory.toUpperCase()}`);
  return score;
}

// ─────────────────────────────────────────────────────────────
//  RULE 4: STATE
// ─────────────────────────────────────────────────────────────
function runStateRules(user, fd, rules, errors, passedRules, score) {
  const allowedStates = rules.allowedStates || [];
  if (allowedStates.length === 0) {
    passedRules.push("Open to all states");
    return score;
  }

  const userState = (fd.state || user?.state || "").toLowerCase().trim();

  if (!userState) {
    errors.push(`STATE: This scheme is restricted to: ${allowedStates.join(", ")}. Please select your state.`);
    return score - 15;
  }

  if (!allowedStates.map(s => s.toLowerCase()).includes(userState)) {
    errors.push(
      `STATE: This scheme is only in: ${allowedStates.join(", ")}. ` +
      `Your state: ${fd.state || user?.state} — not eligible.`
    );
    return score - 25;
  }

  passedRules.push(`State check passed: ${fd.state || user?.state}`);
  return score;
}

// ─────────────────────────────────────────────────────────────
//  RULE 5: GENDER
// ─────────────────────────────────────────────────────────────
function runGenderRules(fd, rules, errors, passedRules, score) {
  if (!rules.gender || rules.gender === "any") {
    passedRules.push("Open to all genders");
    return score;
  }

  const userGender = (fd.gender || "").toLowerCase().trim();

  if (!userGender) {
    errors.push(`GENDER: This scheme is for ${rules.gender} applicants only. Please select your gender.`);
    return score - 15;
  }

  if (userGender !== rules.gender.toLowerCase()) {
    errors.push(
      `GENDER: This scheme is restricted to ${rules.gender} applicants. ` +
      `Your gender: ${fd.gender} — you do not qualify.`
    );
    return score - 30;
  }

  passedRules.push(`Gender check passed: ${fd.gender}`);
  return score;
}

// ─────────────────────────────────────────────────────────────
//  RULE 6: FORM COMPLETENESS
// ─────────────────────────────────────────────────────────────
const REQUIRED_FIELDS = [
  { key: "fullName",    label: "Full Name",          deduction: 8 },
  { key: "dob",         label: "Date of Birth",      deduction: 8 },
  { key: "gender",      label: "Gender",             deduction: 6 },
  { key: "phone",       label: "Phone Number",       deduction: 6 },
  { key: "address",     label: "Address",            deduction: 6 },
  { key: "state",       label: "State",              deduction: 5 },
  { key: "bankAccount", label: "Bank Account Number",deduction: 8 },
  { key: "ifscCode",    label: "IFSC Code",          deduction: 8 },
];

const OPTIONAL_FIELDS = [
  { key: "income",   label: "Annual Income" },
  { key: "category", label: "Category" },
];

function runFormCompletenessRules(fd, errors, warnings, passedRules, score) {
  let missing = 0;

  REQUIRED_FIELDS.forEach(({ key, label, deduction }) => {
    if (!fd[key] || String(fd[key]).trim() === "") {
      errors.push(`FORM: Missing required field — "${label}"`);
      score -= deduction;
      missing++;
    }
  });

  OPTIONAL_FIELDS.forEach(({ key, label }) => {
    if (!fd[key]) {
      warnings.push(`"${label}" not provided — may affect eligibility checks`);
    }
  });

  // IFSC format check
  if (fd.ifscCode && !/^[A-Z]{4}0[A-Z0-9]{6}$/i.test(fd.ifscCode)) {
    errors.push("FORM: IFSC code is invalid. Correct format: 4 letters + 0 + 6 chars. Example: SBIN0001234");
    score -= 5;
  }

  // Phone format check
  if (fd.phone && !/^[6-9]\d{9}$/.test(fd.phone.replace(/\s/g, ""))) {
    errors.push("FORM: Phone number invalid. Must be a 10-digit Indian mobile number starting with 6–9.");
    score -= 5;
  }

  if (missing === 0) {
    passedRules.push(`All ${REQUIRED_FIELDS.length} required form fields are filled`);
  }

  return score;
}

// ─────────────────────────────────────────────────────────────
//  RULE 7: DOCUMENTS
// ─────────────────────────────────────────────────────────────
function runDocumentRules(fd, scheme, errors, warnings, passedRules, score) {
  const required = scheme?.requiredDocuments || [];
  const provided = fd.documentsProvided || [];

  if (required.length === 0) {
    passedRules.push("No specific documents required");
    return score;
  }

  const missing = required.filter(doc => !provided.includes(doc));

  if (missing.length === 0) {
    passedRules.push(`All ${required.length} required documents marked as ready`);
    return score;
  }

  if (missing.length === required.length) {
    errors.push(`DOCUMENTS: No documents provided. Required: ${required.join(", ")}`);
    return score - 20;
  }

  missing.forEach(doc => {
    warnings.push(`DOCUMENT: "${doc}" is required but not marked as ready`);
    score -= 4;
  });

  return score;
}

// ─────────────────────────────────────────────────────────────
//  DOCUMENT MISMATCH DETECTION
// ─────────────────────────────────────────────────────────────
function detectDocumentMismatches(formData) {
  const mismatches = [];
  const fd = formData || {};

  if (fd.fullName && fd.fullName.trim().split(" ").length < 2) {
    mismatches.push("Full name appears incomplete. Use first and last name as on Aadhaar.");
  }

  if (fd.bankAccount && !fd.ifscCode) {
    mismatches.push("Bank account provided but IFSC code is missing.");
  }

  if (fd.ifscCode && !fd.bankAccount) {
    mismatches.push("IFSC code provided but bank account number is missing.");
  }

  if (fd.state && fd.address) {
    const addrLower  = fd.address.toLowerCase();
    const stateWords = fd.state.toLowerCase().split(" ");
    const stateInAddr = stateWords.some(w => w.length > 3 && addrLower.includes(w));
    if (!stateInAddr) {
      mismatches.push(
        `Address does not mention your selected state (${fd.state}). ` +
        `Ensure address and state match your Aadhaar card.`
      );
    }
  }

  return mismatches;
}

// ─────────────────────────────────────────────────────────────
//  SCORE BREAKDOWN
// ─────────────────────────────────────────────────────────────
function getScoreBreakdown(user, scheme, formData) {
  const fd    = formData || {};
  const rules = scheme?.eligibilityCriteria || {};

  // Age — use DOB from form if available
  let age = null;
  if (fd.dob) {
    const dob = new Date(fd.dob);
    if (!isNaN(dob.getTime())) {
      const today = new Date();
      age = today.getFullYear() - dob.getFullYear();
      const m = today.getMonth() - dob.getMonth();
      if (m < 0 || (m === 0 && today.getDate() < dob.getDate())) age--;
    }
  }
  if (age === null) age = Number(user?.age) || null;

  const ageScore = (!rules.minAge && !rules.maxAge) ? 20
    : !age ? 5
    : (age >= (rules.minAge || 0) && age <= (rules.maxAge || 999)) ? 20 : 0;

  const income = Number(fd.income) || Number(user?.income) || 0;
  const incomeScore = !rules.maxIncome ? 25
    : !income ? 10
    : income <= rules.maxIncome ? 25 : 0;

  const userCat = (fd.category || user?.category || "").toLowerCase();
  const cats    = rules.allowedCategories || [];
  const catScore = cats.length === 0 ? 20
    : !userCat ? 5
    : cats.map(c => c.toLowerCase()).includes(userCat) ? 20 : 0;

  const filled = REQUIRED_FIELDS.filter(({ key }) => fd[key] && String(fd[key]).trim() !== "").length;
  const formScore = Math.round((filled / REQUIRED_FIELDS.length) * 20);

  const required = scheme?.requiredDocuments || [];
  const provided = fd.documentsProvided || [];
  const docScore = required.length === 0 ? 15
    : Math.round((provided.filter(d => required.includes(d)).length / required.length) * 15);

  const breakdown = [
    { name: "Age",        score: ageScore,    max: 20 },
    { name: "Income",     score: incomeScore, max: 25 },
    { name: "Category",   score: catScore,    max: 20 },
    { name: "Form Fields",score: formScore,   max: 20 },
    { name: "Documents",  score: docScore,    max: 15 },
  ];

  return { breakdown, total: breakdown.reduce((s, b) => s + b.score, 0) };
}

// ─────────────────────────────────────────────────────────────
//  RECOMMENDATION
// ─────────────────────────────────────────────────────────────
function getRecommendation(score, isEligible, errors) {
  if (score >= 90 && isEligible)
    return { level: "excellent", message: "Excellent! Your application is complete and you are eligible. Submit now!" };
  if (score >= 75 && isEligible)
    return { level: "good",      message: "Good! You are eligible. Fix minor issues to improve your score." };
  if (score >= 60 && isEligible)
    return { level: "fair",      message: "Fair. Fill all required fields. You appear eligible." };
  if (score >= 40)
    return { level: "poor",      message: "Multiple issues found. Review all errors carefully." };
  return { level: "critical",    message: "Critical issues. You may not qualify for this scheme. Check requirements." };
}

// ─────────────────────────────────────────────────────────────
//  HELPERS
// ─────────────────────────────────────────────────────────────
function formatINR(amount) {
  return Number(amount).toLocaleString("en-IN");
}

function isBlockingError(error) {
  return (
    error.startsWith("AGE:") ||
    (error.startsWith("INCOME:") && error.includes("exceeds")) ||
    (error.startsWith("CATEGORY:") && error.includes("do not qualify")) ||
    (error.startsWith("STATE:") && error.includes("not eligible")) ||
    (error.startsWith("GENDER:") && error.includes("do not qualify"))
  );
}

module.exports = {
  checkEligibility,
  detectDocumentMismatches,
  getScoreBreakdown,
  getRecommendation,
  runAgeRules,
  runIncomeRules,
  runCategoryRules,
  runStateRules,
  runGenderRules,
  runFormCompletenessRules,
  runDocumentRules,
};
