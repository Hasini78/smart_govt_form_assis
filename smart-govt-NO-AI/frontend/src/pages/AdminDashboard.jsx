import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { getAdminDashboard, getAllApplications, updateAppStatus, getAllUsers } from "../services/api";
import Navbar from "../components/Navbar";
import toast from "react-hot-toast";

const STATUS_BADGE = {
  draft:"badge-neutral", submitted:"badge-info",
  under_review:"badge-warning", approved:"badge-success", rejected:"badge-danger"
};

export default function AdminDashboard() {
  const navigate    = useNavigate();
  const [stats,     setStats]     = useState(null);
  const [apps,      setApps]      = useState([]);
  const [users,     setUsers]     = useState([]);
  const [activeTab, setActiveTab] = useState("overview");
  const [loading,   setLoading]   = useState(true);
  const [remarksMap,setRemarksMap]= useState({});

  useEffect(() => {
    Promise.all([getAdminDashboard(), getAllApplications(), getAllUsers()])
      .then(([s, a, u]) => {
        setStats(s.data);
        setApps(a.data.applications);
        setUsers(u.data);
      })
      .finally(() => setLoading(false));
  }, []);

  const handleStatusUpdate = async (appId, status) => {
    const remarks = remarksMap[appId] || "";
    try {
      await updateAppStatus(appId, { status, adminRemarks: remarks });
      toast.success(`Application ${status}`);
      setApps(prev => prev.map(a => a._id === appId ? { ...a, status, adminRemarks: remarks } : a));
    } catch (err) {
      toast.error("Failed to update status");
    }
  };

  return (
    <div className="page">
      <Navbar />
      <div className="container" style={{ padding: "32px 24px" }}>
        <div className="page-header">
          <h1 className="section-title">Admin Dashboard</h1>
          <p className="section-sub">Manage applications, users, and schemes</p>
        </div>

        {/* Tabs */}
        <div style={{ display: "flex", gap: 4, marginBottom: 28, background: "rgba(255,255,255,0.04)", padding: 4, borderRadius: 10, width: "fit-content" }}>
          {["overview","applications","users"].map(tab => (
            <button
              key={tab}
              className={`btn btn-sm ${activeTab === tab ? "btn-primary" : ""}`}
              style={activeTab !== tab ? { background: "transparent", color: "var(--text2)" } : {}}
              onClick={() => setActiveTab(tab)}
            >
              {tab === "overview" ? "📊 Overview" : tab === "applications" ? "📋 Applications" : "👥 Users"}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="loading-wrap"><div className="spinner"/></div>
        ) : (
          <>
            {/* ── Overview ───────────────────────────── */}
            {activeTab === "overview" && stats && (
              <>
                <div className="stats-grid mb-32">
                  <div className="stat-card">
                    <div className="stat-number">{stats.totalUsers}</div>
                    <div className="stat-label">Total Citizens</div>
                  </div>
                  <div className="stat-card">
                    <div className="stat-number" style={{ color: "var(--accent)" }}>{stats.totalSchemes}</div>
                    <div className="stat-label">Active Schemes</div>
                  </div>
                  <div className="stat-card">
                    <div className="stat-number">{stats.totalApplications}</div>
                    <div className="stat-label">Total Applications</div>
                  </div>
                  <div className="stat-card">
                    <div className="stat-number" style={{ color: "var(--warning)" }}>{stats.statusBreakdown?.submitted}</div>
                    <div className="stat-label">Pending Review</div>
                  </div>
                  <div className="stat-card">
                    <div className="stat-number" style={{ color: "var(--success)" }}>{stats.statusBreakdown?.approved}</div>
                    <div className="stat-label">Approved</div>
                  </div>
                  <div className="stat-card">
                    <div className="stat-number" style={{ color: "var(--danger)" }}>{stats.statusBreakdown?.rejected}</div>
                    <div className="stat-label">Rejected</div>
                  </div>
                </div>

                <div className="alert alert-info">
                  💡 Go to the <strong>Applications</strong> tab to review and update application statuses.
                </div>
              </>
            )}

            {/* ── Applications ───────────────────────── */}
            {activeTab === "applications" && (
              <>
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Applicant</th>
                        <th>Scheme</th>
                        <th>Score</th>
                        <th>Eligible</th>
                        <th>Status</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {apps.map(app => (
                        <tr key={app._id}>
                          <td>
                            <p style={{ fontWeight: 600 }}>{app.userId?.name}</p>
                            <p style={{ fontSize: "0.78rem", color: "var(--text2)" }}>{app.userId?.email}</p>
                          </td>
                          <td>
                            <p style={{ fontWeight: 600 }}>{app.schemeId?.schemeName}</p>
                            <p style={{ fontSize: "0.78rem", color: "var(--text2)" }}>{app.schemeId?.department}</p>
                          </td>
                          <td>
                            <span style={{ fontFamily: "var(--mono)", color: app.readinessScore >= 80 ? "var(--success)" : "var(--warning)" }}>
                              {app.readinessScore}/100
                            </span>
                          </td>
                          <td>
                            <span className={`badge ${app.isEligible ? "badge-success" : "badge-danger"}`}>
                              {app.isEligible ? "Yes" : "No"}
                            </span>
                          </td>
                          <td>
                            <span className={`badge ${STATUS_BADGE[app.status]}`}>
                              {app.status.replace("_"," ").toUpperCase()}
                            </span>
                          </td>
                          <td>
                            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                              <input
                                className="form-input" style={{ padding: "6px 10px", fontSize: "0.78rem" }}
                                placeholder="Add remarks..."
                                value={remarksMap[app._id] || ""}
                                onChange={e => setRemarksMap(prev => ({ ...prev, [app._id]: e.target.value }))}
                              />
                              <div style={{ display: "flex", gap: 4 }}>
                                <button className="btn btn-success btn-sm" style={{ flex: 1, justifyContent: "center" }}
                                  onClick={() => handleStatusUpdate(app._id, "approved")}>✓ Approve</button>
                                <button className="btn btn-danger btn-sm" style={{ flex: 1, justifyContent: "center" }}
                                  onClick={() => handleStatusUpdate(app._id, "rejected")}>✗ Reject</button>
                              </div>
                              <button className="btn btn-outline btn-sm"
                                onClick={() => handleStatusUpdate(app._id, "under_review")}>Under Review</button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}

            {/* ── Users ──────────────────────────────── */}
            {activeTab === "users" && (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Name</th><th>Email</th><th>Age</th><th>Income</th><th>Category</th><th>State</th><th>Joined</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.map(u => (
                      <tr key={u._id}>
                        <td style={{ fontWeight: 600 }}>{u.name}</td>
                        <td className="text-muted">{u.email}</td>
                        <td>{u.age || "—"}</td>
                        <td>{u.income ? `₹${u.income.toLocaleString("en-IN")}` : "—"}</td>
                        <td>{u.category?.toUpperCase() || "—"}</td>
                        <td>{u.state || "—"}</td>
                        <td className="text-muted">{new Date(u.createdAt).toLocaleDateString("en-IN")}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
