// ─────────────────────────────────────────────────────────────
//  Seed Script — Run once: node seed.js
// ─────────────────────────────────────────────────────────────
const mongoose = require("mongoose");
const bcrypt   = require("bcryptjs");
require("dotenv").config();

const User   = require("./models/User");
const Scheme = require("./models/Scheme");

const MONGO_URI = process.env.MONGO_URI || "mongodb://127.0.0.1:27017/smartgovt";

// ── Common field sets reused across schemes ────────────────
const PERSONAL_FIELDS = [
  { key:"fullName",   label:"Full Name (as on Aadhaar)", type:"text",   required:true,  section:"Personal Details", placeholder:"Exactly as printed on Aadhaar card", hint:"Name must match Aadhaar exactly" },
  { key:"dob",        label:"Date of Birth",             type:"date",   required:true,  section:"Personal Details", hint:"As on Aadhaar" },
  { key:"gender",     label:"Gender",                    type:"select", required:true,  section:"Personal Details", options:["male","female","other"] },
  { key:"phone",      label:"Mobile Number",             type:"text",   required:true,  section:"Personal Details", placeholder:"10-digit number", hint:"Must be linked to Aadhaar" },
  { key:"aadhaarNo",  label:"Aadhaar Number",            type:"text",   required:true,  section:"Personal Details", placeholder:"12-digit Aadhaar number", hint:"Do not enter spaces" },
  { key:"address",    label:"Permanent Address",         type:"textarea",required:true, section:"Personal Details", placeholder:"Full address as on Aadhaar" },
  { key:"state",      label:"State",                     type:"select", required:true,  section:"Personal Details", options:["Andhra Pradesh","Arunachal Pradesh","Assam","Bihar","Chhattisgarh","Goa","Gujarat","Haryana","Himachal Pradesh","Jharkhand","Karnataka","Kerala","Madhya Pradesh","Maharashtra","Manipur","Meghalaya","Mizoram","Nagaland","Odisha","Punjab","Rajasthan","Sikkim","Tamil Nadu","Telangana","Tripura","Uttar Pradesh","Uttarakhand","West Bengal"] },
  { key:"pinCode",    label:"Pin Code",                  type:"text",   required:true,  section:"Personal Details", placeholder:"6-digit pin code" },
];

const BANK_FIELDS = [
  { key:"bankAccount", label:"Bank Account Number", type:"text", required:true, section:"Bank Details", placeholder:"Account number as on passbook", hint:"Must be in applicant's own name" },
  { key:"ifscCode",    label:"IFSC Code",           type:"text", required:true, section:"Bank Details", placeholder:"e.g. SBIN0001234", hint:"11-character code from passbook" },
  { key:"bankName",    label:"Bank Name",           type:"text", required:true, section:"Bank Details", placeholder:"e.g. State Bank of India" },
  { key:"bankBranch",  label:"Branch Name",         type:"text", required:false,section:"Bank Details", placeholder:"Branch location" },
];

const INCOME_CATEGORY_FIELDS = [
  { key:"income",   label:"Annual Family Income (₹)", type:"number", required:true, section:"Economic Details", placeholder:"Total yearly income in rupees", hint:"Income of entire family, not just yours" },
  { key:"category", label:"Caste Category",           type:"select", required:true, section:"Economic Details", options:["general","obc","sc","st"], hint:"As on caste certificate" },
];

async function seed() {
  await mongoose.connect(MONGO_URI);
  console.log("✅ Connected to MongoDB");

  await User.deleteMany({});
  await Scheme.deleteMany({});
  console.log("🗑️  Cleared old data");

  // ── Users ─────────────────────────────────────────────────
  const adminPass   = await bcrypt.hash("admin123",   10);
  const citizenPass = await bcrypt.hash("citizen123", 10);

  await User.create({
    name:"Admin User", email:"admin@smartgovt.in", password:adminPass, role:"admin",
  });

  await User.insertMany([
    { name:"Ramesh Kumar",  email:"ramesh@gmail.com",  password:citizenPass, role:"citizen", age:28, income:120000, category:"obc",     state:"Telangana" },
    { name:"Priya Sharma",  email:"priya@gmail.com",   password:citizenPass, role:"citizen", age:35, income:80000,  category:"sc",      state:"Andhra Pradesh" },
    { name:"Suresh Reddy",  email:"suresh@gmail.com",  password:citizenPass, role:"citizen", age:45, income:250000, category:"general", state:"Karnataka" },
  ]);
  console.log("👤 Users created");

  // ── Schemes ───────────────────────────────────────────────
  await Scheme.insertMany([

    // ── 1. PM KISAN ───────────────────────────────────────
    {
      schemeName:  "PM Kisan Samman Nidhi",
      department:  "Ministry of Agriculture & Farmers Welfare",
      description: "Income support of ₹6,000/year to all small and marginal farmer families across the country.",
      category:    "Agriculture",
      benefits:    "₹6,000 per year (₹2,000 per installment, 3 installments)",
      eligibilityCriteria: { minAge:18, maxAge:70, maxIncome:200000, allowedCategories:[], allowedStates:[], gender:"any" },
      requiredDocuments: ["Aadhaar Card","Bank Passbook","Land Records","Income Certificate"],
      formFields: [
        ...PERSONAL_FIELDS,
        ...INCOME_CATEGORY_FIELDS,
        ...BANK_FIELDS,
        // Agriculture-specific
        { key:"farmerType",      label:"Farmer Type",         type:"select",   required:true,  section:"Agriculture Details", options:["Small Farmer (< 2 hectares)","Marginal Farmer (< 1 hectare)","Tenant Farmer","Sharecropper"] },
        { key:"landArea",        label:"Total Land Area (in Hectares)", type:"number", required:true, section:"Agriculture Details", placeholder:"e.g. 1.5", hint:"Total agricultural land owned" },
        { key:"surveyNumber",    label:"Land Survey Number",  type:"text",     required:true,  section:"Agriculture Details", placeholder:"Survey/Khasra number from land records" },
        { key:"pattaNumber",     label:"Patta/Khata Number",  type:"text",     required:false, section:"Agriculture Details", placeholder:"From revenue records" },
        { key:"village",         label:"Village/Town",        type:"text",     required:true,  section:"Agriculture Details", placeholder:"Village where land is located" },
        { key:"district",        label:"District",            type:"text",     required:true,  section:"Agriculture Details", placeholder:"District name" },
        { key:"cropType",        label:"Main Crop Grown",     type:"select",   required:false, section:"Agriculture Details", options:["Rice","Wheat","Cotton","Sugarcane","Vegetables","Fruits","Other"] },
      ],
    },

    // ── 2. POST MATRIC SCHOLARSHIP ────────────────────────
    {
      schemeName:  "Post Matric Scholarship (SC/ST)",
      department:  "Ministry of Social Justice & Empowerment",
      description: "Scholarship for SC/ST students pursuing post-matric education to support continuation of studies.",
      category:    "Education",
      benefits:    "Full tuition fee reimbursement + maintenance allowance up to ₹1,200/month",
      eligibilityCriteria: { minAge:15, maxAge:30, maxIncome:250000, allowedCategories:["sc","st"], allowedStates:[], gender:"any" },
      requiredDocuments: ["Aadhaar Card","Caste Certificate","Income Certificate","Bank Passbook","Previous Year Marksheet"],
      formFields: [
        ...PERSONAL_FIELDS,
        ...INCOME_CATEGORY_FIELDS,
        ...BANK_FIELDS,
        // Education-specific
        { key:"studentName",      label:"Student Full Name",           type:"text",   required:true,  section:"Academic Details", placeholder:"As on institution records" },
        { key:"courseName",       label:"Course/Programme Name",       type:"text",   required:true,  section:"Academic Details", placeholder:"e.g. B.Tech CSE, B.Com, B.Sc" },
        { key:"courseLevel",      label:"Course Level",                type:"select", required:true,  section:"Academic Details", options:["Diploma","Undergraduate (UG)","Postgraduate (PG)","PhD","Certificate Course"] },
        { key:"yearOfStudy",      label:"Current Year of Study",       type:"select", required:true,  section:"Academic Details", options:["1st Year","2nd Year","3rd Year","4th Year","5th Year"] },
        { key:"institutionName",  label:"Institution/College Name",    type:"text",   required:true,  section:"Academic Details", placeholder:"Full name of college or university" },
        { key:"institutionState", label:"Institution State",           type:"select", required:true,  section:"Academic Details", options:["Andhra Pradesh","Telangana","Karnataka","Tamil Nadu","Maharashtra","Other"] },
        { key:"rollNumber",       label:"Roll Number / Enrollment No", type:"text",   required:true,  section:"Academic Details", placeholder:"As on institution ID card" },
        { key:"previousMarks",    label:"Previous Year Percentage (%)", type:"number",required:true,  section:"Academic Details", placeholder:"e.g. 72.5", hint:"Must be passing marks to continue scholarship" },
        { key:"feeReceiptNo",     label:"Fee Receipt Number",          type:"text",   required:false, section:"Academic Details", placeholder:"Current year fee receipt number" },
        { key:"hosteller",        label:"Residential Status",          type:"select", required:true,  section:"Academic Details", options:["Day Scholar","Hosteller"] },
      ],
    },

    // ── 3. PM AWAS YOJANA ────────────────────────────────
    {
      schemeName:  "Pradhan Mantri Awas Yojana (Urban)",
      department:  "Ministry of Housing & Urban Affairs",
      description: "Subsidy on home loan interest for urban poor to own a pucca house.",
      category:    "Housing",
      benefits:    "Interest subsidy up to ₹2.67 lakh on home loan for EWS/LIG categories",
      eligibilityCriteria: { minAge:21, maxAge:60, maxIncome:600000, allowedCategories:[], allowedStates:[], gender:"any" },
      requiredDocuments: ["Aadhaar Card","Income Certificate","Bank Passbook","Domicile Certificate","Passport Photo","Property Documents"],
      formFields: [
        ...PERSONAL_FIELDS,
        ...INCOME_CATEGORY_FIELDS,
        ...BANK_FIELDS,
        // Housing-specific
        { key:"incomeGroup",      label:"Income Group",                 type:"select", required:true,  section:"Housing Details", options:["EWS (up to ₹3 lakh/year)","LIG (₹3–6 lakh/year)","MIG-I (₹6–12 lakh/year)","MIG-II (₹12–18 lakh/year)"] },
        { key:"propertyType",     label:"Type of Housing Required",     type:"select", required:true,  section:"Housing Details", options:["New Construction","Purchase of New House","Enhancement of Existing House","Slum Redevelopment"] },
        { key:"plotArea",         label:"Plot/Property Area (sq ft)",   type:"number", required:false, section:"Housing Details", placeholder:"e.g. 500", hint:"For new construction or purchase" },
        { key:"loanAmount",       label:"Home Loan Amount Required (₹)", type:"number",required:true,  section:"Housing Details", placeholder:"e.g. 1500000", hint:"Maximum ₹12 lakh for EWS/LIG" },
        { key:"propertyAddress",  label:"Property/Plot Address",        type:"textarea",required:true, section:"Housing Details", placeholder:"Address where house will be built or purchased" },
        { key:"localBodyName",    label:"Local Urban Body Name",        type:"text",   required:true,  section:"Housing Details", placeholder:"e.g. GHMC, HMDA, Municipal Corporation" },
        { key:"existingHouse",    label:"Do you currently own any pucca house?", type:"select", required:true, section:"Housing Details", options:["No","Yes"] },
        { key:"bankLoanAccount",  label:"Home Loan Account Number",     type:"text",   required:false, section:"Housing Details", placeholder:"If loan already sanctioned" },
      ],
    },

    // ── 4. LADLI LAKSHMI ─────────────────────────────────
    {
      schemeName:  "Ladli Lakshmi Yojana",
      department:  "Ministry of Women & Child Development — Madhya Pradesh",
      description: "Financial assistance for girl children in Madhya Pradesh to secure their educational future.",
      category:    "Women & Child",
      benefits:    "₹1,43,000 in installments from birth to age 21 including scholarship support",
      eligibilityCriteria: { minAge:0, maxAge:3, maxIncome:0, allowedCategories:[], allowedStates:["madhya pradesh"], gender:"female" },
      requiredDocuments: ["Aadhaar Card","Birth Certificate","Income Certificate","Ration Card","Parent Aadhaar"],
      formFields: [
        // Parent/Guardian info
        { key:"parentName",      label:"Parent/Guardian Full Name",      type:"text",   required:true,  section:"Parent / Guardian Details", placeholder:"Father or mother's name as on Aadhaar" },
        { key:"parentAadhaar",   label:"Parent Aadhaar Number",         type:"text",   required:true,  section:"Parent / Guardian Details", placeholder:"12-digit parent Aadhaar", hint:"Both parents' Aadhaar needed if available" },
        { key:"parentPhone",     label:"Parent Mobile Number",           type:"text",   required:true,  section:"Parent / Guardian Details", placeholder:"10-digit mobile" },
        { key:"address",         label:"Family Permanent Address",       type:"textarea",required:true, section:"Parent / Guardian Details" },
        { key:"state",           label:"State",                          type:"select", required:true,  section:"Parent / Guardian Details", options:["Madhya Pradesh"] },
        { key:"district",        label:"District",                       type:"text",   required:true,  section:"Parent / Guardian Details", placeholder:"District in Madhya Pradesh" },
        { key:"village",         label:"Village/Town",                   type:"text",   required:true,  section:"Parent / Guardian Details" },
        { key:"pinCode",         label:"Pin Code",                       type:"text",   required:true,  section:"Parent / Guardian Details" },
        // Child info
        { key:"fullName",        label:"Girl Child Full Name",           type:"text",   required:true,  section:"Girl Child Details", placeholder:"Name as on birth certificate", hint:"This is the girl child's name" },
        { key:"dob",             label:"Date of Birth (Girl Child)",     type:"date",   required:true,  section:"Girl Child Details", hint:"Must be within 1 year of application" },
        { key:"gender",          label:"Gender",                         type:"select", required:true,  section:"Girl Child Details", options:["female"] },
        { key:"birthCertNo",     label:"Birth Certificate Number",       type:"text",   required:true,  section:"Girl Child Details", placeholder:"From municipality or hospital" },
        { key:"birthPlace",      label:"Place of Birth",                 type:"text",   required:true,  section:"Girl Child Details", placeholder:"Hospital or home" },
        { key:"childNumber",     label:"Birth Order of This Child",      type:"select", required:true,  section:"Girl Child Details", options:["1st child","2nd child","3rd child or more"], hint:"Scheme primarily for 1st and 2nd girl child" },
        // Income & Bank
        { key:"income",          label:"Annual Family Income (₹)",       type:"number", required:true,  section:"Economic & Bank Details", placeholder:"Total family income per year" },
        { key:"category",        label:"Caste Category",                 type:"select", required:true,  section:"Economic & Bank Details", options:["general","obc","sc","st"] },
        ...BANK_FIELDS,
      ],
    },

  ]);
  console.log("📋 Schemes created with dynamic form fields");

  console.log("\n✅ Seed complete!");
  console.log("─────────────────────────────────────");
  console.log("Admin:   admin@smartgovt.in   / admin123");
  console.log("Citizen: ramesh@gmail.com     / citizen123");
  console.log("─────────────────────────────────────");
  process.exit(0);
}

seed().catch(err => { console.error("Seed failed:", err); process.exit(1); });
