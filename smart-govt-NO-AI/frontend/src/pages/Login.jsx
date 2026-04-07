import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { login } from "../services/api";
import { useAuth } from "../context/AuthContext";
import toast from "react-hot-toast";

export default function Login() {
  const [form,    setForm]    = useState({ email: "", password: "" });
  const [loading, setLoading] = useState(false);
  const { loginUser } = useAuth();
  const navigate      = useNavigate();

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.email || !form.password)
      return toast.error("Fill in all fields");

    setLoading(true);
    try {
      const { data } = await login(form);
      loginUser(data.token, data.user);
      toast.success(`Welcome back, ${data.user.name}!`);
      navigate(data.user.role === "admin" ? "/admin" : "/dashboard");
    } catch (err) {
      toast.error(err.response?.data?.message || "Login failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      {/* Left Panel */}
      <div className="auth-left">
        <div className="auth-logo">🏛️ SmartGovt</div>
        <h1 className="auth-tagline">
          Apply for Government <em>Schemes</em> without confusion.
        </h1>
        <p className="auth-desc">
          Our AI-powered assistant guides you through eligibility checks,
          form filling, and document verification — all in one place.
        </p>
        <div className="auth-feature"><div className="auth-feature-dot"/>Automatic eligibility check</div>
        <div className="auth-feature"><div className="auth-feature-dot"/>Smart form validation</div>
        <div className="auth-feature"><div className="auth-feature-dot"/>Step-by-step guidance</div>
        <div className="auth-feature"><div className="auth-feature-dot"/>Instant PDF generation</div>
      </div>

      {/* Right Panel (Form) */}
      <div className="auth-right">
        <div className="auth-form-wrap">
          <h2 className="auth-form-title">Welcome back</h2>
          <p className="auth-form-sub">Sign in to your citizen account</p>

          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label className="form-label">Email Address</label>
              <input
                className="form-input" type="email"
                name="email" placeholder="you@email.com"
                value={form.email} onChange={handleChange}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Password</label>
              <input
                className="form-input" type="password"
                name="password" placeholder="••••••••"
                value={form.password} onChange={handleChange}
              />
            </div>

            <button className="btn btn-primary btn-full" type="submit" disabled={loading}>
              {loading ? "Signing in..." : "Sign In →"}
            </button>
          </form>

          {/* Demo credentials */}
          <div style={{ marginTop: 20, padding: "14px", background: "rgba(0,188,212,0.08)", borderRadius: 10, border: "1px solid rgba(0,188,212,0.2)" }}>
            <p style={{ fontSize: "0.78rem", color: "var(--text2)", marginBottom: 6, fontWeight: 600 }}>DEMO CREDENTIALS</p>
            <p style={{ fontSize: "0.82rem", color: "var(--text)" }}>Citizen: <code style={{ color: "var(--accent)" }}>ramesh@gmail.com / citizen123</code></p>
            <p style={{ fontSize: "0.82rem", color: "var(--text)", marginTop: 4 }}>Admin: <code style={{ color: "var(--accent)" }}>admin@smartgovt.in / admin123</code></p>
          </div>

          <div className="auth-switch">
            Don't have an account?{" "}
            <a onClick={() => navigate("/register")}>Register here</a>
          </div>
        </div>
      </div>
    </div>
  );
}
