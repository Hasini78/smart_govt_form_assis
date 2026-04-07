import React, { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { getReadinessReport, downloadPDF } from "../services/api";
import Navbar from "../components/Navbar";
import toast from "react-hot-toast";

const STATUS_BADGE = {
  draft:"badge-neutral", submitted:"badge-info",
  under_review:"badge-warning", approved:"badge-success", rejected:"badge-danger"
};

export default function ReadinessReport() {
  const { appId } = useParams();
  const navigate  = useNavigate();
  const [report,   setReport]   = useState(null);
  const [loading,  setLoading]  = useState(true);

  useEffect(() => {
    getReadinessReport(appId)
      .then(r => setReport(r.data))
      .catch(() => toast.error("Failed to load report"))
      .finally(() => setLoading(false));
  }, [appId]);

  if (loading) return <div className="page"><Navbar/><div className="loading-wrap"><div className="spinner"/></div></div>;
  if (!report)  return <div className="page"><Navbar/><div className="container" style={{padding:40}}>Report not found</div></div>;

  const score = report.readinessScore;
  const color = score >= 80 ? "var(--success)" : score >= 60 ? "var(--warning)" : "var(--danger)";
  const r = 70, circ = 2 * Math.PI * r, offset = circ - (score / 100) * circ;

  return (
    <div className="page">
      <Navbar />
      <div className="container" style={{ padding: "32px 24px" }}>
        <button className="btn btn-outline btn-sm mb-24" onClick={() => navigate(-1)}>← Back</button>

        <h1 className="section-title">Readiness Report</h1>
        <p className="section-sub">{report.schemeName} — {report.department}</p>

        <div className="readiness-grid">
          {/* ── Left: Score ─────────────────────────────── */}
          <div>
            <div className="card readiness-summary mb-16">
              <div className="score-ring-wrap" style={{ marginBottom: 20 }}>
                <div className="score-ring" style={{ width: 160, height: 160 }}>
                  <svg width="160" height="160" viewBox="0 0 160 160">
                    <circle cx="80" cy="80" r={r} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="12"/>
                    <circle cx="80" cy="80" r={r} fill="none" stroke={color} strokeWidth="12"
                      strokeDasharray={circ} strokeDashoffset={offset} strokeLinecap="round"
                      style={{ transform: "rotate(-90deg)", transformOrigin: "center", transition: "stroke-dashoffset 1s ease" }}/>
                  </svg>
                  <span className="score-ring-text" style={{ fontSize: "2.2rem", color }}>{score}</span>
                </div>
                <span className="text-muted">Readiness Score</span>
              </div>

              <div className={`badge ${report.isEligible ? "badge-success" : "badge-danger"}`} style={{ fontSize: "0.9rem", padding: "8px 20px", marginBottom: 16 }}>
                {report.isEligible ? "✓ You are Eligible" : "✗ Not Eligible"}
              </div>

              <div className={`badge ${STATUS_BADGE[report.status]}`} style={{ fontSize: "0.82rem" }}>
                Status: {report.status?.replace("_", " ").toUpperCase()}
              </div>

              <div className="divider"/>
              <p className="text-muted" style={{ fontSize: "0.85rem", fontStyle: "italic" }}>
                "{typeof report.recommendation === 'object' ? report.recommendation?.message : report.recommendation}"
              </p>
            </div>

            <div className="card mb-16">
              <h3 style={{ fontWeight: 700, marginBottom: 16 }}>Application Info</h3>
              <div className="elig-item"><span className="elig-item-label">Applicant</span><span className="fw-600">{report.applicantName}</span></div>
              <div className="elig-item"><span className="elig-item-label">Submitted</span><span className="fw-600">{new Date(report.submittedOn).toLocaleDateString("en-IN")}</span></div>
              <div className="elig-item"><span className="elig-item-label">App ID</span><span style={{ fontFamily: "var(--mono)", fontSize: "0.78rem", color: "var(--accent)" }}>{appId}</span></div>
            </div>

            <button className="btn btn-accent btn-full" onClick={() => downloadPDF(appId)}>
              📄 Download PDF
            </button>
          </div>

          {/* ── Right: Details ───────────────────────────── */}
          <div>
            {/* Eligibility Summary */}
            {report.eligibilitySummary && (
              <div className="card mb-16">
                <h3 style={{ fontWeight: 700, marginBottom: 16 }}>Eligibility Summary</h3>
                <div className="elig-criteria-grid">
                  {Object.entries(report.eligibilitySummary).map(([key, val]) => (
                    <div key={key} className="criteria-item">
                      <div className="criteria-label">{key.toUpperCase()}</div>
                      <div className="criteria-row">
                        <span className="text-muted" style={{ fontSize: "0.78rem" }}>Required: {val.required}</span>
                      </div>
                      <div className="criteria-row" style={{ marginTop: 4 }}>
                        <span className="yours">Yours: {val.yours}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Errors */}
            {report.errors?.length > 0 && (
              <div className="card mb-16">
                <h3 style={{ fontWeight: 700, marginBottom: 16, color: "var(--danger)" }}>⚠ Issues Found ({report.errors.length})</h3>
                <ul className="error-list">
                  {report.errors.map((e, i) => (
                    <li key={i} className="error-item" style={{ padding: "10px 0" }}>{e}</li>
                  ))}
                </ul>
              </div>
            )}

            {/* Missing Documents */}
            {report.missingDocuments?.length > 0 && (
              <div className="card mb-16">
                <h3 style={{ fontWeight: 700, marginBottom: 16, color: "var(--warning)" }}>📄 Missing Documents</h3>
                {report.missingDocuments.map((doc, i) => (
                  <div key={i} style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 0", borderBottom: "1px solid var(--border)" }}>
                    <span className="badge badge-danger">Missing</span>
                    <span style={{ fontSize: "0.9rem" }}>{doc}</span>
                  </div>
                ))}
              </div>
            )}

            {score >= 80 && report.isEligible && (
              <div className="alert alert-success">
                🎉 Your application looks great! All major requirements are met.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
