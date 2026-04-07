# 🏛️ Smart Government Form Assistance System
## Version: Without AI (Rule-Based Only)

---

## What This System Does

A full-stack web application that helps Indian citizens apply for government welfare schemes correctly.

### 7 Modules:
1. **Authentication** — Register, login, JWT, bcrypt, role-based access (Citizen / Admin)
2. **Application Form** — Multi-step form with live readiness score (0–100) updated every 700ms
3. **Validation Engine** — 7 rules: Age (from DOB), Income, Category, State, Gender, Form Completeness, Documents
4. **Document Upload + OCR** — Upload Aadhaar/Income/Caste/Bank → Tesseract.js reads it → cross-validates with form
5. **Readiness Report** — Full breakdown of score, errors, missing docs
6. **Guidance Module** — Step-by-step guide + document checklist per scheme
7. **PDF Generation** — Downloadable A4 PDF of complete application

---

## Tech Stack
- **Frontend:** React.js 18, React Router v6, axios, react-hot-toast
- **Backend:** Node.js 18, Express.js 4
- **Database:** MongoDB 6 + Mongoose ODM
- **Auth:** JWT (7-day expiry) + bcryptjs (10 salt rounds)
- **OCR:** Tesseract.js (image→text) + pdf-parse (PDF→text)
- **PDF:** PDFKit (streamed, never stored)
- **File Upload:** Multer

---

## Setup Instructions

### Step 1 — Install MongoDB
Download from: https://www.mongodb.com/try/download/community
- Choose version 7, Windows, MSI package
- Run installer with all defaults
- MongoDB Compass installs automatically alongside it

### Step 2 — Open MongoDB Compass
1. Open MongoDB Compass from Start menu
2. Connection string will show: `mongodb://localhost:27017`
3. Click **Connect**
4. You will see the sidebar — no need to create anything manually

### Step 3 — Install Backend
```bash
cd backend
npm install
```
This installs: express, mongoose, bcryptjs, jsonwebtoken, multer, tesseract.js, pdf-parse, pdfkit, cors, dotenv

### Step 4 — Seed the Database
```bash
node seed.js
```
Expected output:
```
✅ Connected to MongoDB
🗑️  Cleared old data
👤 Users created
📋 Schemes created
✅ Seed complete!
```
Open MongoDB Compass → Refresh → You will see `smartgovt` database with users, schemes, applications collections.

### Step 5 — Start Backend
```bash
node server.js
```
Expected:
```
✅ MongoDB Connected
🚀 Server running on port 5000
```

### Step 6 — Install and Start Frontend
Open a **second terminal**:
```bash
cd frontend
npm install
npm start
```
Browser opens at: http://localhost:3000

---

## Demo Credentials

| Role    | Email                  | Password    |
|---------|------------------------|-------------|
| Citizen | ramesh@gmail.com       | citizen123  |
| Admin   | admin@smartgovt.in     | admin123    |

---

## How to Test Each Feature

### Age Validation Fix
1. Login as citizen → Schemes → Apply Now
2. Enter a date of birth
3. Your **calculated age appears in real time** below the DOB field
4. If your age is outside the scheme's age range, a red error appears immediately
5. The readiness score drops automatically

### Document OCR + Cross-Validation
1. In the Apply Form, click the **Upload & Verify Docs** tab
2. Upload your Aadhaar card (JPG/PNG/PDF)
3. The system reads it and shows a table:
   - **Full Name** — compares what document says vs what you typed
   - **Date of Birth** — compares DOB from Aadhaar vs form
   - **Gender** — compares gender
   - **Father/Husband Name** — shown for reference
   - **Pin Code** — extracted and shown
   - **Nationality** — verified as Indian
4. If name is "Boddapadu Hasini" on Aadhaar but you typed "Hasini Boddapadu" — it shows **⚠ Name order mismatch** in orange with a fix suggestion
5. If income on certificate doesn't match form — shows **✗ Mismatch** in red with the correct value

### PDF Download
1. Submit an application
2. Click **Download PDF** — A4 PDF downloads immediately
3. Contains: personal details, bank details, scheme info, document checklist, validation notes, declaration

### Admin
1. Login as admin → See all applications → Approve or Reject with remarks

---

## Folder Structure
```
smart-govt-final/
├── backend/
│   ├── controllers/
│   │   ├── ocrController.js     ← OCR + cross-validation
│   │   └── ruleEngine.js        ← 7-rule validation engine
│   ├── middleware/
│   │   ├── authMiddleware.js    ← JWT verify
│   │   └── uploadMiddleware.js  ← Multer file upload
│   ├── models/
│   │   ├── User.js
│   │   ├── Scheme.js
│   │   └── Application.js
│   ├── routes/
│   │   ├── authRoutes.js
│   │   ├── schemeRoutes.js
│   │   ├── applicationRoutes.js
│   │   ├── validationRoutes.js
│   │   ├── documentRoutes.js   ← NEW: OCR endpoint
│   │   ├── guidanceRoutes.js
│   │   ├── pdfRoutes.js
│   │   └── adminRoutes.js
│   ├── uploads/                ← temp folder, files deleted after OCR
│   ├── .env
│   ├── seed.js
│   └── server.js
└── frontend/
    └── src/
        ├── pages/
        │   ├── ApplyForm.jsx   ← Updated: age display + Upload tab
        │   └── ...
        ├── components/
        │   └── Navbar.jsx
        └── services/
            └── api.js
```
