import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { getMyApps, withdrawApp, downloadPDF } from "../services/api";
import Navbar from "../components/Navbar";
import toast from "react-hot-toast";

const STATUS_BADGE = {
  draft:"badge-neutral", submitted:"badge-info",
  under_review:"badge-warning", approved:"badge-success", rejected:"badge-danger"
};

export default function MyApplications() {
  const navigate = useNavigate();
  const [apps,    setApps]    = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter,  setFilter]  = useState("all");

  const load = () => {
    setLoading(true);
    getMyApps().then(r => setApps(r.data)).finally(() => setLoading(false));
  };
  useEffect(load, []);

  const filtered = filter === "all" ? apps : apps.filter(a => a.status === filter);

  const handleWithdraw = async (id) => {
    if (!window.confirm("Withdraw this application?")) return;
    try {
      await withdrawApp(id);
      toast.success("Application withdrawn");
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to withdraw");
    }
  };

  return (
    <div className="page">
      <Navbar />
      <div className="container" style={{ padding: "32px 24px" }}>
        <div className="page-header">
          <h1 className="section-title">My Applications</h1>
          <p className="section-sub">Track all your scheme applications</p>

          <div style={{ display: "flex", gap: 8, marginTop: 16, flexWrap: "wrap" }}>
            {["all","submitted","under_review","approved","rejected","draft"].map(s => (
              <button
                key={s}
                className={`btn btn-sm ${filter === s ? "btn-primary" : "btn-outline"}`}
                onClick={() => setFilter(s)}
              >
                {s.replace("_", " ").toUpperCase()}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="loading-wrap"><div className="spinner"/></div>
        ) : filtered.length === 0 ? (
          <div className="empty-state card">
            <h3>No applications found</h3>
            <p style={{ marginTop: 8, marginBottom: 20 }}>
              {filter === "all" ? "You haven't applied for any schemes yet." : `No ${filter} applications.`}
            </p>
            <button className="btn btn-primary" onClick={() => navigate("/schemes")}>Browse Schemes</button>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            {filtered.map(app => (
              <div key={app._id} className="card" style={{ padding: "24px" }}>
                <div className="flex-between mb-16">
                  <div>
                    <h3 style={{ fontWeight: 700, fontSize: "1.05rem", marginBottom: 4 }}>
                      {app.schemeId?.schemeName}
                    </h3>
                    <p className="text-muted" style={{ fontSize: "0.85rem" }}>
                      {app.schemeId?.department} · Applied {new Date(app.createdAt).toLocaleDateString("en-IN")}
                    </p>
                  </div>
                  <span className={`badge ${STATUS_BADGE[app.status]}`} style={{ fontSize: "0.85rem" }}>
                    {app.status.replace("_", " ").toUpperCase()}
                  </span>
                </div>

                {/* Progress */}
                <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 16 }}>
                  <span className="text-muted" style={{ fontSize: "0.82rem", width: 100 }}>Readiness</span>
                  <div className="progress-bar" style={{ flex: 1 }}>
                    <div className="progress-fill" style={{
                      width: `${app.readinessScore}%`,
                      background: app.readinessScore >= 80 ? "var(--success)" : app.readinessScore >= 60 ? "var(--warning)" : "var(--danger)"
                    }}/>
                  </div>
                  <span style={{ fontFamily: "var(--mono)", fontSize: "0.85rem", color: app.readinessScore >= 80 ? "var(--success)" : "var(--warning)" }}>
                    {app.readinessScore}/100
                  </span>
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <span className={`badge ${app.isEligible ? "badge-success" : "badge-danger"}`}>
                    {app.isEligible ? "✓ Eligible" : "✗ Not Eligible"}
                  </span>

                  <div style={{ marginLeft: "auto", display: "flex", gap: 8 }}>
                    <button className="btn btn-outline btn-sm" onClick={() => navigate(`/application/${app._id}`)}>
                      View Report
                    </button>
                    <button className="btn btn-accent btn-sm" onClick={() => downloadPDF(app._id)}>
                      PDF
                    </button>
                    {["submitted","draft"].includes(app.status) && (
                      <button className="btn btn-danger btn-sm" onClick={() => handleWithdraw(app._id)}>
                        Withdraw
                      </button>
                    )}
                  </div>
                </div>

                {app.adminRemarks && (
                  <div className="alert alert-info" style={{ marginTop: 14, marginBottom: 0 }}>
                    <strong>Admin Remarks:</strong> {app.adminRemarks}
                  </div>
                )}

                {app.validationErrors?.length > 0 && (
                  <details style={{ marginTop: 12 }}>
                    <summary style={{ cursor: "pointer", fontSize: "0.85rem", color: "var(--warning)" }}>
                      ⚠ {app.validationErrors.length} issue(s) found
                    </summary>
                    <ul className="error-list" style={{ marginTop: 8 }}>
                      {app.validationErrors.map((e, i) => <li key={i} className="error-item">{e}</li>)}
                    </ul>
                  </details>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
