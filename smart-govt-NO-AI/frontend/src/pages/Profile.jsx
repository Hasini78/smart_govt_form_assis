import React, { useEffect, useState } from "react";
import { updateProfile } from "../services/api";
import { useAuth } from "../context/AuthContext";
import Navbar from "../components/Navbar";
import toast from "react-hot-toast";

const STATES = ["Andhra Pradesh","Arunachal Pradesh","Assam","Bihar","Chhattisgarh","Goa","Gujarat",
  "Haryana","Himachal Pradesh","Jharkhand","Karnataka","Kerala","Madhya Pradesh","Maharashtra",
  "Manipur","Meghalaya","Mizoram","Nagaland","Odisha","Punjab","Rajasthan","Sikkim","Tamil Nadu",
  "Telangana","Tripura","Uttar Pradesh","Uttarakhand","West Bengal"];

export default function Profile() {
  const { user, loginUser } = useAuth();
  const [form,    setForm]    = useState({ name:"", phone:"", address:"", age:"", income:"", category:"", state:"" });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (user) setForm({
      name:     user.name     || "",
      phone:    user.phone    || "",
      address:  user.address  || "",
      age:      user.age      || "",
      income:   user.income   || "",
      category: user.category || "",
      state:    user.state    || "",
    });
  }, [user]);

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSave = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const { data } = await updateProfile({ ...form, age: Number(form.age), income: Number(form.income) });
      loginUser(localStorage.getItem("token"), data.user);
      toast.success("Profile updated!");
    } catch (err) {
      toast.error("Failed to update profile");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="page">
      <Navbar />
      <div className="container" style={{ padding: "32px 24px", maxWidth: 700 }}>
        <div className="page-header">
          <h1 className="section-title">My Profile</h1>
          <p className="section-sub">Keep your profile updated for accurate eligibility checks</p>
        </div>

        <div className="card">
          <div style={{ display: "flex", alignItems: "center", gap: 16, marginBottom: 28, padding: "16px 20px", background: "rgba(0,188,212,0.06)", borderRadius: 12, border: "1px solid rgba(0,188,212,0.15)" }}>
            <div style={{ width: 56, height: 56, borderRadius: "50%", background: "var(--blue2)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "1.5rem", fontWeight: 700 }}>
              {user?.name?.[0]?.toUpperCase()}
            </div>
            <div>
              <p style={{ fontWeight: 700, fontSize: "1.1rem" }}>{user?.name}</p>
              <p className="text-muted" style={{ fontSize: "0.85rem" }}>{user?.email} · {user?.role?.toUpperCase()}</p>
            </div>
          </div>

          <form onSubmit={handleSave}>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Full Name</label>
                <input className="form-input" name="name" value={form.name} onChange={handleChange} />
              </div>
              <div className="form-group">
                <label className="form-label">Phone Number</label>
                <input className="form-input" name="phone" value={form.phone} onChange={handleChange} />
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Age</label>
                <input className="form-input" type="number" name="age" value={form.age} onChange={handleChange} />
              </div>
              <div className="form-group">
                <label className="form-label">Annual Income (₹)</label>
                <input className="form-input" type="number" name="income" value={form.income} onChange={handleChange} />
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Category</label>
                <select className="form-select" name="category" value={form.category} onChange={handleChange}>
                  <option value="">Select</option>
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
              <label className="form-label">Permanent Address</label>
              <textarea className="form-textarea" name="address" value={form.address} onChange={handleChange} />
            </div>

            <button className="btn btn-primary" type="submit" disabled={loading}>
              {loading ? "Saving..." : "Save Changes"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
