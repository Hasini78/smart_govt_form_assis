import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { getMyApps, getSchemes } from "../services/api";
import { useAuth } from "../context/AuthContext";
import Navbar from "../components/Navbar";

const STATUS_BADGE = {
  draft:        "badge-neutral",
  submitted:    "badge-info",
  under_review: "badge-warning",
  approved:     "badge-success",
  rejected:     "badge-danger",
};

export default function Dashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [apps,    setApps]    = useState([]);
  const [schemes, setSchemes] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([getMyApps(), getSchemes()])
      .then(([a, s]) => { setApps(a.data); setSchemes(s.data.slice(0, 4)); })
      .finally(() => setLoading(false));
  }, []);

  const stats = {
    total:    apps.length,
    approved: apps.filter(a => a.status === "approved").length,
    pending:  apps.filter(a => ["submitted","under_review"].includes(a.status)).length,
    rejected: apps.filter(a => a.status === "rejected").length,
  };

  return (
    <div className="page">
      <Navbar />
      <div className="container" style={{ padding: "32px 24px" }}>
        {/* Welcome */}
        <div className="mb-32">
          <h1 style={{ fontSize: "1.8rem", fontWeight: 700 }}>
            Good day, <span className="text-accent">{user?.name?.split(" ")[0]}</span> 👋
          </h1>
          <p className="text-muted" style={{ marginTop: 6 }}>Here's your application overview</p>
        </div>

        {/* Stats */}
        <div className="stats-grid mb-32">
          <div className="stat-card">
            <div className="stat-number">{stats.total}</div>
            <div className="stat-label">Total Applications</div>
          </div>
          <div className="stat-card">
            <div className="stat-number" style={{ color: "var(--success)" }}>{stats.approved}</div>
            <div className="stat-label">Approved</div>
          </div>
          <div className="stat-card">
            <div className="stat-number" style={{ color: "var(--warning)" }}>{stats.pending}</div>
            <div className="stat-label">Under Review</div>
          </div>
          <div className="stat-card">
            <div className="stat-number" style={{ color: "var(--danger)" }}>{stats.rejected}</div>
            <div className="stat-label">Rejected</div>
          </div>
        </div>

        {/* Recent Applications */}
        <div className="flex-between mb-16">
          <h2 style={{ fontSize: "1.2rem", fontWeight: 700 }}>Recent Applications</h2>
          <button className="btn btn-outline btn-sm" onClick={() => navigate("/my-applications")}>View All →</button>
        </div>

        {loading ? (
          <div className="loading-wrap"><div className="spinner"/></div>
        ) : apps.length === 0 ? (
          <div className="empty-state card mb-32">
            <h3>No applications yet</h3>
            <p style={{ marginTop: 8, marginBottom: 20 }}>Browse schemes and apply for the ones you're eligible for</p>
            <button className="btn btn-primary" onClick={() => navigate("/schemes")}>Browse Schemes</button>
          </div>
        ) : (
          <div className="table-wrap mb-32">
            <table>
              <thead>
                <tr>
                  <th>Scheme</th>
                  <th>Department</th>
                  <th>Status</th>
                  <th>Readiness</th>
                  <th>Applied On</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {apps.slice(0, 5).map(app => (
                  <tr key={app._id}>
                    <td style={{ fontWeight: 600 }}>{app.schemeId?.schemeName}</td>
                    <td className="text-muted">{app.schemeId?.department}</td>
                    <td>
                      <span className={`badge ${STATUS_BADGE[app.status]}`}>
                        {app.status.replace("_", " ").toUpperCase()}
                      </span>
                    </td>
                    <td>
                      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <div className="progress-bar" style={{ width: 80 }}>
                          <div className="progress-fill" style={{
                            width: `${app.readinessScore}%`,
                            background: app.readinessScore >= 80 ? "var(--success)" : app.readinessScore >= 60 ? "var(--warning)" : "var(--danger)"
                          }}/>
                        </div>
                        <span style={{ fontSize: "0.8rem", fontFamily: "var(--mono)" }}>{app.readinessScore}%</span>
                      </div>
                    </td>
                    <td className="text-muted">{new Date(app.createdAt).toLocaleDateString("en-IN")}</td>
                    <td>
                      <button className="btn btn-outline btn-sm" onClick={() => navigate(`/application/${app._id}`)}>
                        View
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Available Schemes */}
        <div className="flex-between mb-16">
          <h2 style={{ fontSize: "1.2rem", fontWeight: 700 }}>Available Schemes</h2>
          <button className="btn btn-outline btn-sm" onClick={() => navigate("/schemes")}>All Schemes →</button>
        </div>

        <div className="schemes-grid">
          {schemes.map(scheme => (
            <div key={scheme._id} className="scheme-card" onClick={() => navigate(`/apply/${scheme._id}`)}>
              <div className="scheme-card-dept">{scheme.department}</div>
              <div className="scheme-card-name">{scheme.schemeName}</div>
              <div className="scheme-card-desc">{scheme.description}</div>
              {scheme.benefits && (
                  <div style={{ margin:"8px 0", padding:"7px 10px",
                    background:"rgba(0,200,83,0.08)", borderRadius:7,
                    border:"1px solid rgba(0,200,83,0.2)" }}>
                    <span style={{ fontSize:"0.76rem", color:"var(--success)", fontWeight:600 }}>✓ Benefit: </span>
                    <span style={{ fontSize:"0.8rem", color:"var(--text)" }}>{scheme.benefits}</span>
                  </div>
                )}
                <div className="scheme-card-footer">
                <span className={`badge badge-info`}>{scheme.category}</span>
                <span className="scheme-docs">📄 {scheme.requiredDocuments?.length} docs required</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
