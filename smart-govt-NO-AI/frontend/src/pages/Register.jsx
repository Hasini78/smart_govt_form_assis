import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { register } from "../services/api";
import { useAuth } from "../context/AuthContext";
import toast from "react-hot-toast";

const STATES = ["Andhra Pradesh","Arunachal Pradesh","Assam","Bihar","Chhattisgarh","Goa","Gujarat",
  "Haryana","Himachal Pradesh","Jharkhand","Karnataka","Kerala","Madhya Pradesh","Maharashtra",
  "Manipur","Meghalaya","Mizoram","Nagaland","Odisha","Punjab","Rajasthan","Sikkim","Tamil Nadu",
  "Telangana","Tripura","Uttar Pradesh","Uttarakhand","West Bengal"];

export default function Register() {
  const [form, setForm] = useState({
    name: "", email: "", password: "", phone: "",
    age: "", income: "", category: "", state: "", address: "",
  });
  const [loading, setLoading] = useState(false);
  const { loginUser } = useAuth();
  const navigate = useNavigate();

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name || !form.email || !form.password)
      return toast.error("Name, Email, and Password are required");
    if (form.password.length < 6)
      return toast.error("Password must be at least 6 characters");

    setLoading(true);
    try {
      const { data } = await register({
        ...form,
        age:    form.age    ? Number(form.age)    : undefined,
        income: form.income ? Number(form.income) : undefined,
      });
      loginUser(data.token, data.user);
      toast.success("Account created successfully!");
      navigate("/dashboard");
    } catch (err) {
      toast.error(err.response?.data?.message || "Registration failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-left">
        <div className="auth-logo">🏛️ SmartGovt</div>
        <h1 className="auth-tagline">
          Your complete profile helps us match the <em>right schemes</em> for you.
        </h1>
        <p className="auth-desc">
          Provide your details once. Our system automatically checks your eligibility
          across hundreds of government schemes.
        </p>
        <div className="auth-feature"><div className="auth-feature-dot"/>Income-based filtering</div>
        <div className="auth-feature"><div className="auth-feature-dot"/>Category-wise scheme matching</div>
        <div className="auth-feature"><div className="auth-feature-dot"/>State-specific schemes</div>
        <div className="auth-feature"><div className="auth-feature-dot"/>Age-appropriate benefits</div>
      </div>

      <div className="auth-right">
        <div className="auth-form-wrap" style={{ maxWidth: 500 }}>
          <h2 className="auth-form-title">Create Account</h2>
          <p className="auth-form-sub">Register as a citizen to apply for schemes</p>

          <form onSubmit={handleSubmit}>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Full Name *</label>
                <input className="form-input" name="name" placeholder="As on Aadhaar" value={form.name} onChange={handleChange} />
              </div>
              <div className="form-group">
                <label className="form-label">Phone Number</label>
                <input className="form-input" name="phone" placeholder="10-digit mobile" value={form.phone} onChange={handleChange} />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Email Address *</label>
              <input className="form-input" type="email" name="email" placeholder="you@email.com" value={form.email} onChange={handleChange} />
            </div>

            <div className="form-group">
              <label className="form-label">Password *</label>
              <input className="form-input" type="password" name="password" placeholder="Min. 6 characters" value={form.password} onChange={handleChange} />
            </div>

            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Age</label>
                <input className="form-input" type="number" name="age" placeholder="Your age" value={form.age} onChange={handleChange} />
              </div>
              <div className="form-group">
                <label className="form-label">Annual Income (₹)</label>
                <input className="form-input" type="number" name="income" placeholder="e.g. 120000" value={form.income} onChange={handleChange} />
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Category</label>
                <select className="form-select" name="category" value={form.category} onChange={handleChange}>
                  <option value="">Select Category</option>
                  <option value="general">General</option>
                  <option value="obc">OBC</option>
                  <option value="sc">SC</option>
                  <option value="st">ST</option>
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">State</label>
                <select className="form-select" name="state" value={form.state} onChange={handleChange}>
                  <option value="">Select State</option>
                  {STATES.map(s => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Address</label>
              <textarea className="form-textarea" name="address" placeholder="Your permanent address" value={form.address} onChange={handleChange} style={{ minHeight: 70 }} />
            </div>

            <button className="btn btn-primary btn-full" type="submit" disabled={loading}>
              {loading ? "Creating Account..." : "Create Account →"}
            </button>
          </form>

          <div className="auth-switch">
            Already have an account? <a onClick={() => navigate("/login")}>Sign in</a>
          </div>
        </div>
      </div>
    </div>
  );
}
