# Smart Govt Backend — Complete API Reference
## Base URL: `http://localhost:5000/api`

---

## 🔐 AUTH ROUTES

### Register (Citizen)
```
POST /auth/register
Body: { name, email, password, phone, address, age, income, category, state }
Response: { message, token, user: { id, name, email, role } }
```

### Login
```
POST /auth/login
Body: { email, password }
Response: { message, token, user: { id, name, email, role } }
```

### Get My Profile
```
GET /auth/profile
Headers: Authorization: Bearer <token>
Response: User object (no password)
```

### Update My Profile
```
PUT /auth/profile
Headers: Authorization: Bearer <token>
Body: { name, phone, address, age, income, category, state }
Response: { message, user }
```

---

## 📋 SCHEME ROUTES

### Get All Active Schemes
```
GET /schemes?category=Education&search=scholarship
Response: [ array of schemes ]
```

### Get Single Scheme
```
GET /schemes/:id
Response: scheme object
```

### Create Scheme (Admin only)
```
POST /schemes
Headers: Authorization: Bearer <admin_token>
Body: {
  schemeName, department, description, category, benefits,
  eligibilityCriteria: { minAge, maxAge, maxIncome, allowedCategories, allowedStates, gender },
  requiredDocuments: ["Aadhaar Card", ...],
  lastDateToApply
}
```

### Update Scheme (Admin only)
```
PUT /schemes/:id
Headers: Authorization: Bearer <admin_token>
```

### Delete/Deactivate Scheme (Admin only)
```
DELETE /schemes/:id
Headers: Authorization: Bearer <admin_token>
```

---

## 📝 APPLICATION ROUTES

### Submit Application
```
POST /application/apply
Headers: Authorization: Bearer <token>
Body: {
  schemeId: "...",
  formData: {
    fullName, dob, gender, phone, address, state, income,
    category, bankAccount, ifscCode, additionalInfo,
    documentsProvided: ["Aadhaar Card", "Income Certificate"]
  }
}
Response: { message, application, readinessScore, isEligible, errors }
```

### Save as Draft
```
POST /application/draft
Headers: Authorization: Bearer <token>
Body: { schemeId, formData }
Response: { message, draft, readinessScore, errors }
```

### Get My Applications
```
GET /application/my
Headers: Authorization: Bearer <token>
Response: [ list of my applications with scheme names ]
```

### Get Single Application
```
GET /application/:id
Headers: Authorization: Bearer <token>
Response: full application with scheme and user details
```

### Withdraw Application
```
DELETE /application/:id
Headers: Authorization: Bearer <token>
```

---

## ✅ VALIDATION ROUTES

### Live Eligibility Check (while filling form)
```
POST /validate/check
Headers: Authorization: Bearer <token>
Body: { schemeId, formData }
Response: {
  isEligible: true/false,
  readinessScore: 85,
  errors: ["Missing field: Bank Account"],
  message: "✅ You are eligible for this scheme"
}
```

### Full Readiness Report
```
GET /validate/readiness/:applicationId
Headers: Authorization: Bearer <token>
Response: {
  readinessScore, isEligible, errors,
  missingDocuments, eligibilitySummary, recommendation
}
```

---

## 📚 GUIDANCE ROUTES

### Get Step-by-Step Guide for a Scheme
```
GET /guidance/:schemeId
Headers: Authorization: Bearer <token>
Response: { steps, documentChecklist, faq, benefits, ... }
```

### General Application Tips
```
GET /guidance/general/tips
Response: { generalTips, commonMistakes }
```

---

## 📄 PDF ROUTES

### Download Application PDF
```
GET /pdf/:applicationId
Headers: Authorization: Bearer <token>
Response: PDF file stream (application/pdf)
```
*In frontend use:*
```javascript
window.open(`http://localhost:5000/api/pdf/${applicationId}?token=${token}`)
// OR fetch with blob:
const res = await fetch('/api/pdf/' + id, { headers: { Authorization: 'Bearer ' + token } });
const blob = await res.blob();
const url = URL.createObjectURL(blob);
window.open(url);
```

---

## 👨‍💼 ADMIN ROUTES (Admin token required for all)

### Dashboard Stats
```
GET /admin/dashboard
Response: { totalUsers, totalSchemes, totalApplications, statusBreakdown }
```

### View All Applications
```
GET /admin/applications?status=submitted&schemeId=...&page=1&limit=20
Response: { applications, total, page, pages }
```

### Approve / Reject Application
```
PUT /admin/applications/:id/status
Body: { status: "approved" | "rejected" | "under_review", adminRemarks: "..." }
```

### View All Citizens
```
GET /admin/users
Response: [ list of all citizens ]
```

### Create Another Admin
```
POST /admin/create-admin
Body: { name, email, password }
```

---

## 🚀 HOW FRONTEND CONNECTS (axios example)

```javascript
import axios from 'axios';

const API = axios.create({ baseURL: 'http://localhost:5000/api' });

// Add token to every request automatically
API.interceptors.request.use(config => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Usage in components:
const login = async (email, password) => {
  const { data } = await API.post('/auth/login', { email, password });
  localStorage.setItem('token', data.token);
};

const getSchemes    = ()            => API.get('/schemes');
const applyScheme   = (schemeId, formData) => API.post('/application/apply', { schemeId, formData });
const checkEligible = (schemeId, formData) => API.post('/validate/check',    { schemeId, formData });
const getReadiness  = (appId)       => API.get(`/validate/readiness/${appId}`);
const getGuide      = (schemeId)    => API.get(`/guidance/${schemeId}`);
const downloadPDF   = (appId)       => API.get(`/pdf/${appId}`, { responseType: 'blob' });
```

---

## 📦 INSTALLATION

```bash
cd smart-govt-backend
npm install
node seed.js        # populate sample data
node server.js      # start server

# OR for auto-reload during development:
npm run dev
```

**MongoDB must be running:** `mongod` or use MongoDB Compass

---

## 🗃️ DATABASE COLLECTIONS (for PPT screenshots)

Open MongoDB Compass → smartgovt database → you will see:
- `users`        — citizens and admins
- `schemes`      — government schemes
- `applications` — citizen applications
