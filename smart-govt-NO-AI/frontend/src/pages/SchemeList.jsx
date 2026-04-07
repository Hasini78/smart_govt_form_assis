import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { getSchemes } from "../services/api";
import Navbar from "../components/Navbar";

const CATEGORIES = ["All", "Agriculture", "Education", "Housing", "Health", "Women & Child", "Employment"];

export default function SchemeList() {
  const navigate  = useNavigate();
  const [schemes,  setSchemes]  = useState([]);
  const [filtered, setFiltered] = useState([]);
  const [loading,  setLoading]  = useState(true);
  const [search,   setSearch]   = useState("");
  const [category, setCategory] = useState("All");

  useEffect(() => {
    getSchemes().then(r => {
      setSchemes(r.data);
      setFiltered(r.data);
    }).finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    let result = schemes;
    if (category !== "All") result = result.filter(s => s.category === category);
    if (search)             result = result.filter(s =>
      s.schemeName.toLowerCase().includes(search.toLowerCase()) ||
      s.department.toLowerCase().includes(search.toLowerCase())
    );
    setFiltered(result);
  }, [search, category, schemes]);

  return (
    <div className="page">
      <Navbar />
      <div className="container" style={{ padding: "32px 24px" }}>
        <div className="page-header">
          <h1 className="section-title">Government Schemes</h1>
          <p className="section-sub">Browse and apply for schemes you're eligible for</p>

          {/* Search + Filter bar */}
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginTop: 20 }}>
            <input
              className="form-input" style={{ maxWidth: 360 }}
              placeholder="🔍  Search schemes..."
              value={search} onChange={e => setSearch(e.target.value)}
            />
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {CATEGORIES.map(cat => (
                <button
                  key={cat}
                  className={`btn btn-sm ${category === cat ? "btn-accent" : "btn-outline"}`}
                  onClick={() => setCategory(cat)}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>
        </div>

        {loading ? (
          <div className="loading-wrap"><div className="spinner"/></div>
        ) : filtered.length === 0 ? (
          <div className="empty-state">
            <h3>No schemes found</h3>
            <p>Try changing search or category filter</p>
          </div>
        ) : (
          <>
            <p className="text-muted mb-16" style={{ fontSize: "0.88rem" }}>
              Showing <strong style={{ color: "var(--text)" }}>{filtered.length}</strong> schemes
            </p>
            <div className="schemes-grid">
              {filtered.map(scheme => (
                <div key={scheme._id} className="scheme-card" onClick={() => navigate(`/apply/${scheme._id}`)}>
                  <div className="scheme-card-dept">{scheme.department}</div>
                  <div className="scheme-card-name">{scheme.schemeName}</div>
                  <div className="scheme-card-desc">{scheme.description}</div>

                  {scheme.benefits && (
                    <div style={{ marginBottom: 14, padding: "8px 12px", background: "rgba(0,200,83,0.08)", borderRadius: 8, border: "1px solid rgba(0,200,83,0.2)" }}>
                      <span style={{ fontSize: "0.78rem", color: "var(--success)", fontWeight: 600 }}>✓ Benefit: </span>
                      <span style={{ fontSize: "0.82rem", color: "var(--text)" }}>{scheme.benefits}</span>
                    </div>
                  )}

                  <div className="scheme-card-footer">
                    <span className="badge badge-info">{scheme.category}</span>
                    <span className="scheme-docs">📄 {scheme.requiredDocuments?.length} docs required</span>
                  </div>

                  <button
                    className="btn btn-primary btn-sm btn-full"
                    style={{ marginTop: 16 }}
                    onClick={(e) => { e.stopPropagation(); navigate(`/apply/${scheme._id}`); }}
                  >
                    Apply Now →
                  </button>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
