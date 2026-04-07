import React from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { Toaster } from "react-hot-toast";
import { AuthProvider, useAuth } from "./context/AuthContext";
import "./index.css";

// Pages
import Login          from "./pages/Login";
import Register       from "./pages/Register";
import Dashboard      from "./pages/Dashboard";
import SchemeList     from "./pages/SchemeList";
import ApplyForm      from "./pages/ApplyForm";
import MyApplications from "./pages/MyApplications";
import ReadinessReport from "./pages/ReadinessReport";
import Profile        from "./pages/Profile";
import AdminDashboard from "./pages/AdminDashboard";

// ── Route Guards ──────────────────────────────────────────
function PrivateRoute({ children, adminOnly = false }) {
  const { user, loading } = useAuth();
  if (loading) return <div style={{ display:"flex", justifyContent:"center", marginTop: 80 }}><div className="spinner"/></div>;
  if (!user)   return <Navigate to="/login" replace />;
  if (adminOnly && user.role !== "admin") return <Navigate to="/dashboard" replace />;
  return children;
}

function PublicRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (user)    return <Navigate to={user.role === "admin" ? "/admin" : "/dashboard"} replace />;
  return children;
}

// ── App Router ────────────────────────────────────────────
function AppRoutes() {
  return (
    <Routes>
      <Route path="/login"    element={<PublicRoute><Login /></PublicRoute>} />
      <Route path="/register" element={<PublicRoute><Register /></PublicRoute>} />
      <Route path="/dashboard"          element={<PrivateRoute><Dashboard /></PrivateRoute>} />
      <Route path="/schemes"            element={<PrivateRoute><SchemeList /></PrivateRoute>} />
      <Route path="/apply/:schemeId"    element={<PrivateRoute><ApplyForm /></PrivateRoute>} />
      <Route path="/my-applications"    element={<PrivateRoute><MyApplications /></PrivateRoute>} />
      <Route path="/application/:appId" element={<PrivateRoute><ReadinessReport /></PrivateRoute>} />
      <Route path="/profile"            element={<PrivateRoute><Profile /></PrivateRoute>} />
      <Route path="/admin"              element={<PrivateRoute adminOnly><AdminDashboard /></PrivateRoute>} />
      <Route path="/admin/applications" element={<PrivateRoute adminOnly><AdminDashboard /></PrivateRoute>} />
      <Route path="/admin/users"        element={<PrivateRoute adminOnly><AdminDashboard /></PrivateRoute>} />
      <Route path="/"  element={<Navigate to="/login" replace />} />
      <Route path="*"  element={<Navigate to="/login" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Toaster
          position="top-right"
          toastOptions={{
            style: { background: "#112240", color: "#e8eaf6", border: "1px solid rgba(255,255,255,0.1)" },
            success: { iconTheme: { primary: "#00c853", secondary: "#112240" } },
            error:   { iconTheme: { primary: "#f44336", secondary: "#112240" } },
          }}
        />
        <AppRoutes />
      </BrowserRouter>
    </AuthProvider>
  );
}
