import axios from "axios";

const API = axios.create({
  baseURL: "http://localhost:5000/api",
});

// Automatically attach JWT token to every request
API.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// ── Auth ─────────────────────────────────────────────────
export const register      = (data) => API.post("/auth/register", data);
export const login         = (data) => API.post("/auth/login", data);
export const getProfile    = ()     => API.get("/auth/profile");
export const updateProfile = (data) => API.put("/auth/profile", data);

// ── Schemes ───────────────────────────────────────────────
export const getSchemes    = (params) => API.get("/schemes", { params });
export const getSchemeById = (id)     => API.get(`/schemes/${id}`);

// ── Applications ──────────────────────────────────────────
export const applyScheme = (data) => API.post("/application/apply", data);
export const saveDraft   = (data) => API.post("/application/draft", data);
export const getMyApps   = ()     => API.get("/application/my");
export const getAppById  = (id)   => API.get(`/application/${id}`);
export const withdrawApp = (id)   => API.delete(`/application/${id}`);

// ── Validation ────────────────────────────────────────────
// Live check while filling form
export const checkEligibility   = (data)       => API.post("/validate/check", data);
// Check eligibility across multiple schemes at once
export const bulkCheckEligibility = (schemeIds) => API.post("/validate/bulk-check", { schemeIds });
// Full readiness report for a submitted application
export const getReadinessReport = (id)         => API.get(`/validate/readiness/${id}`);
// Category-wise score breakdown for charts
export const getScoreBreakdown  = (id)         => API.get(`/validate/score-breakdown/${id}`);

// ── Guidance ──────────────────────────────────────────────
export const getGuidance    = (schemeId) => API.get(`/guidance/${schemeId}`);
export const getGeneralTips = ()         => API.get("/guidance/general/tips");

// ── PDF ───────────────────────────────────────────────────
export const downloadPDF = async (applicationId) => {
  const response = await API.get(`/pdf/${applicationId}`, { responseType: "blob" });
  const url      = URL.createObjectURL(new Blob([response.data], { type: "application/pdf" }));
  const link     = document.createElement("a");
  link.href      = url;
  link.download  = `Application_${applicationId}.pdf`;
  link.click();
  URL.revokeObjectURL(url);
};

// ── Admin ─────────────────────────────────────────────────
export const getAdminDashboard  = ()           => API.get("/admin/dashboard");
export const getAllApplications  = (params)     => API.get("/admin/applications", { params });
export const updateAppStatus    = (id, data)   => API.put(`/admin/applications/${id}/status`, data);
export const getAllUsers         = ()           => API.get("/admin/users");

export default API;

// ── Document Upload & OCR ─────────────────────────────────
export const uploadDocument = (formDataPayload) =>
  API.post("/document/upload", formDataPayload, {
    headers: { "Content-Type": "multipart/form-data" },
  });
