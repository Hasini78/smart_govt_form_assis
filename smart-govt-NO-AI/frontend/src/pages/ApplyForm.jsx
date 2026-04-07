import React, { useEffect, useState, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
  getSchemeById, checkEligibility, applyScheme,
  getGuidance, downloadPDF, uploadDocument,
} from "../services/api";
import Navbar from "../components/Navbar";
import toast from "react-hot-toast";

const STATES = ["Andhra Pradesh","Arunachal Pradesh","Assam","Bihar","Chhattisgarh","Goa","Gujarat",
  "Haryana","Himachal Pradesh","Jharkhand","Karnataka","Kerala","Madhya Pradesh","Maharashtra",
  "Manipur","Meghalaya","Mizoram","Nagaland","Odisha","Punjab","Rajasthan","Sikkim","Tamil Nadu",
  "Telangana","Tripura","Uttar Pradesh","Uttarakhand","West Bengal"];

const DOC_TYPE_MAP = {
  "Aadhaar Card":"aadhaar","Income Certificate":"income",
  "Caste Certificate":"caste","Bank Passbook":"bank",
  "PAN Card":"pan","Land Records":"land","Disability Certificate":"disability",
};

const DOC_INFO = {
  "Aadhaar Card":       { icon:"🪪", tip:"Name on Aadhaar must match form EXACTLY (same order)" },
  "Income Certificate": { icon:"💰", tip:"Must show annual income on official letterhead (Tahsildar)" },
  "Caste Certificate":  { icon:"📜", tip:"Category on certificate must match what you select in form" },
  "Bank Passbook":      { icon:"🏦", tip:"Upload first page showing account number and IFSC code" },
  "PAN Card":           { icon:"🗂️", tip:"Name must match Aadhaar exactly" },
  "Land Records":       { icon:"🌾", tip:"Required for agriculture schemes — must show your name" },
  "Disability Certificate": { icon:"♿", tip:"Must show minimum 40% disability" },
  "Birth Certificate":  { icon:"📋", tip:"Official birth certificate from hospital or municipality" },
  "Domicile Certificate": { icon:"🏠", tip:"Proof of residence in the state" },
  "Property Documents": { icon:"🏗️", tip:"Sale deed or property registration documents" },
  "Previous Year Marksheet": { icon:"📝", tip:"Mark sheet from previous academic year" },
  "Parent Aadhaar":     { icon:"🪪", tip:"Aadhaar card of parent or guardian" },
  "Ration Card":        { icon:"🗂️", tip:"Family ration card showing all members" },
  "Passport Photo":     { icon:"📷", tip:"Recent passport-size photo, white background" },
};

function statusColor(s) {
  if (s === "match")        return "var(--success)";
  if (s === "mismatch")     return "var(--danger)";
  if (s === "order_mismatch" || s === "partial_match") return "var(--warning)";
  if (s === "info")         return "var(--accent)";
  return "var(--text2)";
}
function statusIcon(s) {
  if (s === "match")  return "✓";
  if (s === "mismatch") return "✗";
  if (s === "order_mismatch" || s === "partial_match") return "⚠";
  if (s === "info")   return "ℹ";
  return "—";
}

export default function ApplyForm() {
  const { schemeId } = useParams();
  const navigate     = useNavigate();

  const [scheme,     setScheme]     = useState(null);
  const [guidance,   setGuidance]   = useState(null);
  const [form,       setForm]       = useState({});
  const [validation, setValidation] = useState(null);
  const [loading,    setLoading]    = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [checking,   setChecking]   = useState(false);
  const [submitted,  setSubmitted]  = useState(null);
  const [activeTab,  setActiveTab]  = useState("form");
  const [ocrResults, setOcrResults] = useState({});
  const [uploading,  setUploading]  = useState(null);

  useEffect(() => {
    Promise.all([getSchemeById(schemeId), getGuidance(schemeId)])
      .then(([s, g]) => {
        setScheme(s.data);
        setGuidance(g.data);
        // Build empty form from scheme's formFields
        const empty = { documentsProvided: [] };
        (s.data.formFields || []).forEach(f => { empty[f.key] = f.type === "checkbox" ? false : ""; });
        // Always ensure core validation fields are present
        ["income","category","state","gender","dob"].forEach(k => { if (!empty[k]) empty[k] = ""; });
        setForm(empty);
      })
      .catch(() => toast.error("Failed to load scheme"))
      .finally(() => setLoading(false));
  }, [schemeId]);

  const liveCheck = useCallback(async (formData) => {
    if (!schemeId) return;
    setChecking(true);
    try {
      const { data } = await checkEligibility({ schemeId, formData });
      setValidation(data);
    } catch {}
    finally { setChecking(false); }
  }, [schemeId]);

  const handleChange = (key, value) => {
    const newForm = { ...form, [key]: value };
    setForm(newForm);
    clearTimeout(window._checkTimer);
    window._checkTimer = setTimeout(() => liveCheck(newForm), 700);
  };

  const handleDocToggle = (doc) => {
    const docs    = form.documentsProvided || [];
    const updated = docs.includes(doc) ? docs.filter(d => d !== doc) : [...docs, doc];
    const newForm = { ...form, documentsProvided: updated };
    setForm(newForm);
    liveCheck(newForm);
  };

  // Auto-fill a field from OCR suggestion
  const handleAutoFill = (key, value) => {
    const newForm = { ...form, [key]: value };
    setForm(newForm);
    toast.success(`${key} updated from document`);
    liveCheck(newForm);
  };

  const handleDocUpload = async (docName, file) => {
    if (!file) return;
    setUploading(docName);
    const payload = new FormData();
    payload.append("document", file);
    payload.append("docType", DOC_TYPE_MAP[docName] || "other");
    payload.append("formData", JSON.stringify(form));
    try {
      const { data } = await uploadDocument(payload);
      setOcrResults(prev => ({ ...prev, [docName]: data }));
      if (data.success && !(form.documentsProvided || []).includes(docName)) {
        const newForm = { ...form, documentsProvided: [...(form.documentsProvided || []), docName] };
        setForm(newForm);
        liveCheck(newForm);
      }
      if (data.trustScore >= 80)      toast.success(`${docName} verified ✓`);
      else if (data.trustScore >= 50) toast(`${docName}: some fields don't match`, { icon:"⚠️" });
      else                            toast.error(`${docName}: mismatches found — check below`);
    } catch (err) {
      toast.error("Upload failed: " + (err.response?.data?.message || err.message));
    } finally {
      setUploading(null);
    }
  };

  const handleSubmit = async () => {
    setSubmitting(true);
    try {
      const { data } = await applyScheme({ schemeId, formData: form });
      setSubmitted(data);
      toast.success("Application submitted successfully!");
    } catch (err) {
      toast.error(err.response?.data?.message || "Submission failed");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <div className="page"><Navbar/><div className="loading-wrap"><div className="spinner"/></div></div>;
  if (!scheme) return <div className="page"><Navbar/><div className="container" style={{padding:40}}>Scheme not found</div></div>;

  if (submitted) {
    return (
      <div className="page">
        <Navbar />
        <div className="container" style={{ padding:"60px 24px", maxWidth:600 }}>
          <div className="card" style={{ textAlign:"center", padding:"48px 40px" }}>
            <div style={{ fontSize:"4rem", marginBottom:16 }}>✅</div>
            <h2 style={{ fontSize:"1.5rem", fontWeight:700, marginBottom:8 }}>Application Submitted!</h2>
            <p className="text-muted" style={{ marginBottom:24 }}>Your application is under review.</p>
            <div style={{ background:"rgba(0,188,212,0.08)", border:"1px solid rgba(0,188,212,0.2)",
              borderRadius:12, padding:20, marginBottom:28 }}>
              <p style={{ fontSize:"0.8rem", color:"var(--text2)", marginBottom:6 }}>APPLICATION ID</p>
              <p style={{ fontFamily:"var(--mono)", color:"var(--accent)", wordBreak:"break-all" }}>{submitted.application._id}</p>
              <div style={{ display:"flex", justifyContent:"space-between", marginTop:16 }}>
                <div>
                  <p style={{ fontSize:"0.78rem", color:"var(--text2)" }}>Readiness Score</p>
                  <p style={{ fontSize:"1.4rem", fontWeight:700, fontFamily:"var(--mono)",
                    color: submitted.readinessScore >= 80 ? "var(--success)" : "var(--warning)" }}>
                    {submitted.readinessScore}/100
                  </p>
                </div>
                <div>
                  <p style={{ fontSize:"0.78rem", color:"var(--text2)" }}>Eligibility</p>
                  <p style={{ fontSize:"1rem", fontWeight:700,
                    color: submitted.isEligible ? "var(--success)" : "var(--danger)" }}>
                    {submitted.isEligible ? "✓ Eligible" : "✗ Not Eligible"}
                  </p>
                </div>
              </div>
            </div>
            <div style={{ display:"flex", gap:12, justifyContent:"center", flexWrap:"wrap" }}>
              <button className="btn btn-accent" onClick={() => downloadPDF(submitted.application._id)}>📄 Download PDF</button>
              <button className="btn btn-outline" onClick={() => navigate(`/application/${submitted.application._id}`)}>View Report</button>
              <button className="btn btn-outline" onClick={() => navigate("/dashboard")}>Dashboard</button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Group form fields by section
  const sections = {};
  (scheme.formFields || []).forEach(f => {
    if (!sections[f.section]) sections[f.section] = [];
    sections[f.section].push(f);
  });

  return (
    <div className="page">
      <Navbar />
      <div className="container" style={{ padding:"28px 24px" }}>
        <div className="mb-24">
          <button className="btn btn-outline btn-sm mb-16" onClick={() => navigate("/schemes")}>← Back to Schemes</button>
          <h1 style={{ fontSize:"1.4rem", fontWeight:700 }}>{scheme.schemeName}</h1>
          <p className="text-muted">{scheme.department} &nbsp;·&nbsp; {scheme.category}</p>
          {scheme.benefits && (
            <div style={{ marginTop:10, padding:"8px 14px", background:"rgba(0,200,83,0.08)",
              borderRadius:8, border:"1px solid rgba(0,200,83,0.2)", display:"inline-block" }}>
              <span style={{ fontSize:"0.82rem", color:"var(--success)" }}>✓ Benefit: {scheme.benefits}</span>
            </div>
          )}
        </div>

        {/* Tabs */}
        <div style={{ display:"flex", gap:4, marginBottom:24, background:"rgba(255,255,255,0.04)",
          padding:4, borderRadius:10, width:"fit-content" }}>
          {[["form","📝 Application Form"],["documents","📄 Upload & Verify Docs"],["guidance","📚 Guide"]].map(([tab, label]) => (
            <button key={tab}
              className={`btn btn-sm ${activeTab === tab ? "btn-primary" : ""}`}
              style={activeTab !== tab ? { background:"transparent", color:"var(--text2)" } : {}}
              onClick={() => setActiveTab(tab)}>
              {label}
            </button>
          ))}
        </div>

        {activeTab === "guidance" && <GuidanceTab guidance={guidance} />}

        {activeTab === "documents" && (
          <DocumentsTab
            scheme={scheme} form={form}
            ocrResults={ocrResults} uploading={uploading}
            onUpload={handleDocUpload} onToggle={handleDocToggle}
            onAutoFill={handleAutoFill}
          />
        )}

        {activeTab === "form" && (
          <div className="apply-layout">
            {/* ── DYNAMIC FORM ──────────────────────────── */}
            <div>
              {/* Documents needed banner */}
              <div className="card mb-16">
                <h3 style={{ fontWeight:700, marginBottom:14, color:"var(--accent)" }}>📋 Documents Required for This Scheme</h3>
                {scheme.requiredDocuments?.map(doc => {
                  const info    = DOC_INFO[doc] || { icon:"📄", tip:"Ensure document is valid" };
                  const result  = ocrResults[doc];
                  const trust   = result?.trustScore;
                  return (
                    <div key={doc} style={{ display:"flex", alignItems:"center", gap:10,
                      padding:"8px 0", borderBottom:"1px solid var(--border)" }}>
                      <span>{info.icon}</span>
                      <div style={{ flex:1 }}>
                        <span style={{ fontSize:"0.88rem", fontWeight:600 }}>{doc}</span>
                        <p style={{ fontSize:"0.74rem", color:"var(--text2)", marginTop:1 }}>💡 {info.tip}</p>
                      </div>
                      {result
                        ? <span className={`badge ${trust >= 80 ? "badge-success" : trust >= 50 ? "badge-warning" : "badge-danger"}`}>
                            {trust >= 80 ? "✓" : "⚠"} {trust}%
                          </span>
                        : <span className="badge badge-neutral" style={{ fontSize:"0.7rem" }}>Not uploaded</span>
                      }
                    </div>
                  );
                })}
                <button className="btn btn-outline btn-sm" style={{ marginTop:12 }}
                  onClick={() => setActiveTab("documents")}>
                  Upload & Verify Documents →
                </button>
              </div>

              {/* Render each section */}
              {Object.entries(sections).map(([sectionName, fields]) => (
                <div key={sectionName} className="card mb-16">
                  <h3 style={{ fontWeight:700, marginBottom:20, color:"var(--accent)" }}>
                    {sectionName === "Personal Details"    ? "👤" :
                     sectionName === "Bank Details"        ? "🏦" :
                     sectionName === "Economic Details"    ? "💰" :
                     sectionName === "Agriculture Details" ? "🌾" :
                     sectionName === "Academic Details"    ? "🎓" :
                     sectionName === "Housing Details"     ? "🏠" :
                     sectionName === "Girl Child Details"  ? "👧" :
                     sectionName === "Parent / Guardian Details" ? "👨‍👩‍👧" : "📋"}
                    {" "}{sectionName}
                  </h3>

                  <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:"0 20px" }}>
                    {fields.map(field => (
                      <DynamicField
                        key={field.key}
                        field={field}
                        value={form[field.key] || ""}
                        onChange={val => handleChange(field.key, val)}
                        scheme={scheme}
                        form={form}
                        stateOptions={STATES}
                        // full-width for textarea
                        fullWidth={field.type === "textarea"}
                      />
                    ))}
                  </div>
                </div>
              ))}

              {/* Documents checklist */}
              <div className="card mb-16">
                <h3 style={{ fontWeight:700, marginBottom:14, color:"var(--accent)" }}>📄 Documents I Have Ready</h3>
                <p className="text-muted mb-16" style={{ fontSize:"0.83rem" }}>
                  Tick each document you have collected. Then go to <strong>Upload &amp; Verify Docs</strong> to verify them.
                </p>
                {scheme.requiredDocuments?.map(doc => (
                  <label key={doc} style={{ display:"flex", alignItems:"center", gap:12,
                    padding:"10px 0", borderBottom:"1px solid var(--border)", cursor:"pointer" }}>
                    <input type="checkbox"
                      checked={(form.documentsProvided || []).includes(doc)}
                      onChange={() => handleDocToggle(doc)}
                      style={{ width:18, height:18, accentColor:"var(--accent)", cursor:"pointer" }} />
                    <span style={{ fontSize:"0.88rem" }}>{doc}</span>
                    {ocrResults[doc] && (
                      <span className={`badge ${ocrResults[doc].trustScore >= 80 ? "badge-success" : "badge-warning"}`}
                        style={{ marginLeft:"auto", fontSize:"0.7rem" }}>
                        OCR {ocrResults[doc].trustScore}%
                      </span>
                    )}
                    {!(form.documentsProvided || []).includes(doc) && !ocrResults[doc] && (
                      <span className="badge badge-danger" style={{ marginLeft:"auto", fontSize:"0.7rem" }}>Missing</span>
                    )}
                  </label>
                ))}
              </div>

              <button className="btn btn-primary btn-full" onClick={handleSubmit}
                disabled={submitting} style={{ padding:"16px", fontSize:"1rem" }}>
                {submitting ? "Submitting..." : "Submit Application →"}
              </button>
            </div>

            {/* ── SIDEBAR ───────────────────────────────── */}
            <div className="apply-sidebar">
              <div className="eligibility-panel">
                <h3>
                  Readiness Score{" "}
                  {checking && <span style={{ fontSize:"0.75rem", color:"var(--text2)" }}>checking...</span>}
                </h3>
                {validation ? (
                  <>
                    <ScoreRing score={validation.readinessScore} />
                    <div style={{ marginTop:16 }}>
                      <div className={`alert ${validation.isEligible ? "alert-success" : "alert-warning"}`}
                        style={{ marginBottom:12 }}>{validation.message}</div>
                      {validation.errors?.length > 0 && (
                        <ul className="error-list">
                          {validation.errors.map((e, i) => <li key={i} className="error-item">{e}</li>)}
                        </ul>
                      )}
                      {validation.warnings?.length > 0 && (
                        <ul className="error-list" style={{ marginTop:8 }}>
                          {validation.warnings.map((w, i) => (
                            <li key={i} className="error-item" style={{ color:"var(--warning)" }}>⚠ {w}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </>
                ) : (
                  <p className="text-muted" style={{ fontSize:"0.85rem" }}>Fill the form to see your eligibility score</p>
                )}
              </div>

              <div className="eligibility-panel">
                <h3>Scheme Requirements</h3>
                {scheme.eligibilityCriteria?.minAge && (
                  <div className="elig-item">
                    <span className="elig-item-label">Age</span>
                    <span className="elig-item-val">{scheme.eligibilityCriteria.minAge}–{scheme.eligibilityCriteria.maxAge || "∞"} yrs</span>
                  </div>
                )}
                {scheme.eligibilityCriteria?.maxIncome > 0 && (
                  <div className="elig-item">
                    <span className="elig-item-label">Max Income</span>
                    <span className="elig-item-val">₹{scheme.eligibilityCriteria.maxIncome?.toLocaleString("en-IN")}</span>
                  </div>
                )}
                {scheme.eligibilityCriteria?.allowedCategories?.length > 0 && (
                  <div className="elig-item">
                    <span className="elig-item-label">Category</span>
                    <span className="elig-item-val">{scheme.eligibilityCriteria.allowedCategories.join(", ").toUpperCase()}</span>
                  </div>
                )}
                {scheme.eligibilityCriteria?.gender !== "any" && (
                  <div className="elig-item">
                    <span className="elig-item-label">Gender</span>
                    <span className="elig-item-val" style={{ textTransform:"capitalize" }}>{scheme.eligibilityCriteria.gender}</span>
                  </div>
                )}
                <div className="elig-item">
                  <span className="elig-item-label">Benefits</span>
                  <span className="elig-item-val text-success" style={{ fontSize:"0.82rem" }}>{scheme.benefits}</span>
                </div>
              </div>

              {Object.keys(ocrResults).length > 0 && (
                <div className="eligibility-panel">
                  <h3>Document Verification</h3>
                  {Object.entries(ocrResults).map(([docName, result]) => (
                    <div key={docName} style={{ marginBottom:10 }}>
                      <div style={{ display:"flex", justifyContent:"space-between", marginBottom:4 }}>
                        <span style={{ fontSize:"0.82rem", fontWeight:600 }}>{docName}</span>
                        <span className={`badge ${result.trustScore >= 80 ? "badge-success" : result.trustScore >= 50 ? "badge-warning" : "badge-danger"}`}
                          style={{ fontSize:"0.7rem" }}>{result.trustScore}%</span>
                      </div>
                      {result.validationResults?.filter(r => ["mismatch","order_mismatch","partial_match"].includes(r.status)).map((r, i) => (
                        <p key={i} style={{ fontSize:"0.74rem", color:"var(--danger)", marginTop:2 }}>✗ {r.field}</p>
                      ))}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ── Dynamic Field Renderer ────────────────────────────────
function DynamicField({ field, value, onChange, scheme, form, stateOptions, fullWidth }) {
  const wrapStyle = { gridColumn: fullWidth ? "1 / -1" : "auto" };

  // Real-time age check for DOB field
  let ageHint = null;
  if (field.key === "dob" && value) {
    const dob = new Date(value);
    const today = new Date();
    let age = today.getFullYear() - dob.getFullYear();
    const m = today.getMonth() - dob.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < dob.getDate())) age--;
    if (age >= 0 && age <= 120) {
      const minAge = scheme.eligibilityCriteria?.minAge;
      const maxAge = scheme.eligibilityCriteria?.maxAge;
      const ok = (!minAge || age >= minAge) && (!maxAge || age <= maxAge);
      ageHint = (
        <p style={{ fontSize:"0.78rem", marginTop:4,
          color: ok ? "var(--success)" : "var(--danger)" }}>
          Your age: <strong>{age} years</strong>
          {minAge && maxAge && ` — Required: ${minAge}–${maxAge}`}
          {!ok && " ✗ Not in range"}{ok && " ✓ In range"}
        </p>
      );
    }
  }

  // Income limit check
  let incomeHint = null;
  if (field.key === "income" && value && scheme.eligibilityCriteria?.maxIncome > 0) {
    const ok = Number(value) <= scheme.eligibilityCriteria.maxIncome;
    incomeHint = (
      <p style={{ fontSize:"0.78rem", marginTop:4,
        color: ok ? "var(--success)" : "var(--danger)" }}>
        Scheme limit: ₹{scheme.eligibilityCriteria.maxIncome.toLocaleString("en-IN")}
        {ok ? " ✓ Within limit" : " ✗ Exceeds limit"}
      </p>
    );
  }

  // IFSC validation
  let ifscHint = null;
  if (field.key === "ifscCode" && value && !/^[A-Z]{4}0[A-Z0-9]{6}$/i.test(value)) {
    ifscHint = <p style={{ fontSize:"0.78rem", color:"var(--danger)", marginTop:4 }}>✗ Format: SBIN0001234</p>;
  }

  // Phone validation
  let phoneHint = null;
  if (field.key === "phone" && value && !/^[6-9]\d{9}$/.test(value)) {
    phoneHint = <p style={{ fontSize:"0.78rem", color:"var(--danger)", marginTop:4 }}>✗ Must be 10 digits starting with 6–9</p>;
  }

  const inputStyle = { width:"100%" };

  return (
    <div className="form-group" style={wrapStyle}>
      <label className="form-label">
        {field.label} {field.required && <span style={{ color:"var(--danger)" }}>*</span>}
      </label>

      {field.type === "text" && (
        <input className="form-input" style={field.key === "ifscCode" ? { ...inputStyle, fontFamily:"var(--mono)", textTransform:"uppercase" } : inputStyle}
          placeholder={field.placeholder} value={value}
          onChange={e => onChange(e.target.value)} />
      )}

      {field.type === "number" && (
        <input className="form-input" type="number" style={inputStyle}
          placeholder={field.placeholder} value={value}
          onChange={e => onChange(e.target.value)} />
      )}

      {field.type === "date" && (
        <input className="form-input" type="date" style={inputStyle}
          value={value} onChange={e => onChange(e.target.value)} />
      )}

      {field.type === "textarea" && (
        <textarea className="form-textarea" style={inputStyle}
          placeholder={field.placeholder} value={value}
          onChange={e => onChange(e.target.value)} />
      )}

      {field.type === "select" && (
        <select className="form-select" style={inputStyle}
          value={value} onChange={e => onChange(e.target.value)}>
          <option value="">Select {field.label}</option>
          {(field.key === "state" ? stateOptions : (field.options || [])).map(opt => (
            <option key={opt} value={opt}>{opt}</option>
          ))}
        </select>
      )}

      {ageHint}
      {incomeHint}
      {ifscHint}
      {phoneHint}

      {field.hint && !ageHint && !incomeHint && !ifscHint && !phoneHint && (
        <p style={{ fontSize:"0.76rem", color:"var(--text2)", marginTop:4 }}>💡 {field.hint}</p>
      )}
    </div>
  );
}

// ── Documents Tab ──────────────────────────────────────────
function DocumentsTab({ scheme, form, ocrResults, uploading, onUpload, onToggle, onAutoFill }) {
  const requiredDocs = scheme?.requiredDocuments || [];
  return (
    <div style={{ maxWidth:820 }}>
      <div className="alert alert-info" style={{ marginBottom:24 }}>
        <strong>How this works:</strong> Upload each document. The system reads it using OCR and compares it
        with your form entries. <strong>Name order mismatches</strong> are detected — if your name is in a
        different order on the document, you will see a button to <strong>auto-fix your form</strong>.
      </div>

      {requiredDocs.map((docName, i) => {
        const result    = ocrResults[docName];
        const isLoading = uploading === docName;
        const info      = DOC_INFO[docName] || { icon:"📄", tip:"Ensure document is clear and readable" };
        const borderColor = result
          ? (result.trustScore >= 80 ? "var(--success)" : result.trustScore >= 50 ? "var(--warning)" : "var(--danger)")
          : "var(--border)";

        return (
          <div key={i} style={{ border:`1.5px solid ${borderColor}`, borderRadius:12,
            padding:20, marginBottom:18 }}>

            <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:12 }}>
              <div style={{ display:"flex", alignItems:"center", gap:10 }}>
                <span style={{ fontSize:"1.4rem" }}>{info.icon}</span>
                <div>
                  <div style={{ fontWeight:700, fontSize:"0.95rem" }}>{docName}</div>
                  <div style={{ fontSize:"0.76rem", color:"var(--text2)" }}>💡 {info.tip}</div>
                </div>
              </div>
              {result && (
                <span className={`badge ${result.trustScore >= 80 ? "badge-success" : result.trustScore >= 50 ? "badge-warning" : "badge-danger"}`}>
                  {result.trustScore >= 80 ? "✓ Verified" : result.trustScore >= 50 ? "⚠ Review" : "✗ Mismatch"} — {result.trustScore}%
                </span>
              )}
            </div>

            {result?.message && (
              <div style={{ fontSize:"0.82rem", padding:"8px 12px", borderRadius:6, marginBottom:12,
                background: result.trustScore >= 80 ? "rgba(0,200,83,0.08)" : "rgba(255,145,0,0.08)",
                color: result.trustScore >= 80 ? "var(--success)" : "var(--warning)" }}>
                {result.message}
              </div>
            )}

            <label style={{ display:"inline-block", cursor: isLoading ? "not-allowed" : "pointer",
              background: result ? "transparent" : "var(--blue2)",
              color: result ? "var(--accent)" : "#fff",
              border:`1.5px solid ${result ? "var(--accent)" : "var(--blue2)"}`,
              borderRadius:8, padding:"8px 18px", fontSize:"0.85rem", fontWeight:600 }}>
              {isLoading ? "⏳ Reading document..." : result ? "↺ Re-upload" : "📤 Upload Document"}
              <input type="file" accept=".jpg,.jpeg,.png,.pdf" style={{ display:"none" }}
                disabled={isLoading} onChange={e => onUpload(docName, e.target.files[0])} />
            </label>
            <span style={{ fontSize:"0.76rem", color:"var(--text2)", marginLeft:12 }}>JPG, PNG or PDF — max 5MB</span>

            {/* OCR Results Table with auto-fill buttons */}
            {result?.validationResults?.length > 0 && (
              <div style={{ marginTop:16, border:"1px solid var(--border)", borderRadius:8, overflow:"hidden" }}>
                <div style={{ background:"rgba(255,255,255,0.06)", padding:"8px 16px",
                  fontSize:"0.82rem", fontWeight:700, display:"flex", justifyContent:"space-between" }}>
                  <span>Cross-Validation Results</span>
                  <span style={{ color: result.trustScore >= 80 ? "var(--success)" : result.trustScore >= 50 ? "var(--warning)" : "var(--danger)" }}>
                    Trust Score: {result.trustScore}%
                  </span>
                </div>

                {result.validationResults.map((vr, j) => (
                  <div key={j}>
                    <div style={{
                      display:"grid", gridTemplateColumns:"1.2fr 1fr 1fr 36px",
                      gap:"0 10px", padding:"10px 16px",
                      borderTop:"1px solid var(--border)",
                      background: vr.status === "mismatch" ? "rgba(244,67,54,0.08)"
                        : vr.status === "order_mismatch" ? "rgba(255,145,0,0.10)"
                        : vr.status === "info" ? "rgba(0,188,212,0.04)"
                        : "transparent",
                      alignItems:"center",
                    }}>
                      <div>
                        <div style={{ fontSize:"0.82rem", fontWeight:600, color:"var(--text2)" }}>{vr.field}</div>
                        {vr.status === "order_mismatch" && (
                          <div style={{ fontSize:"0.7rem", color:"var(--warning)", marginTop:2 }}>⚠ Name order differs from document</div>
                        )}
                        {vr.status === "info" && (
                          <div style={{ fontSize:"0.7rem", color:"var(--accent)", marginTop:2 }}>Reference info</div>
                        )}
                      </div>
                      <div>
                        <div style={{ fontSize:"0.7rem", color:"var(--text2)" }}>You typed:</div>
                        <div style={{ fontSize:"0.82rem" }}>{vr.formValue}</div>
                      </div>
                      <div>
                        <div style={{ fontSize:"0.7rem", color:"var(--text2)" }}>Document says:</div>
                        <div style={{ fontSize:"0.82rem", fontWeight:600,
                          color: statusColor(vr.status) }}>
                          {vr.documentValue}
                        </div>
                      </div>
                      <div style={{ fontSize:"1.2rem", textAlign:"center", color: statusColor(vr.status) }}>
                        {statusIcon(vr.status)}
                      </div>
                    </div>

                    {/* Auto-fill button for name mismatches */}
                    {(vr.status === "mismatch" || vr.status === "order_mismatch" || vr.status === "partial_match") && vr.autoFillKey && vr.documentValue && vr.documentValue !== "Not filled" && (
                      <div style={{ padding:"8px 16px", background:"rgba(21,101,192,0.08)",
                        borderTop:"1px solid var(--border)", display:"flex", alignItems:"center", justifyContent:"space-between" }}>
                        <span style={{ fontSize:"0.8rem", color:"var(--text2)" }}>
                          {vr.status === "order_mismatch"
                            ? `⚠ Name order wrong — document says "${vr.documentValue}"`
                            : `✗ ${vr.suggestion}`}
                        </span>
                        <button
                          onClick={() => onAutoFill(vr.autoFillKey, vr.documentValue)}
                          style={{ background:"var(--blue2)", color:"#fff", border:"none",
                            borderRadius:6, padding:"5px 12px", fontSize:"0.78rem",
                            cursor:"pointer", fontWeight:600, whiteSpace:"nowrap", marginLeft:10 }}>
                          ✏ Fix in Form
                        </button>
                      </div>
                    )}

                    {/* Suggestion line for non-autofillable mismatches */}
                    {(vr.status === "mismatch" || vr.status === "order_mismatch") && !vr.autoFillKey && vr.suggestion && (
                      <div style={{ padding:"8px 16px",
                        background: vr.status === "mismatch" ? "rgba(244,67,54,0.08)" : "rgba(255,145,0,0.08)",
                        borderTop:"1px solid var(--border)", fontSize:"0.82rem",
                        color: vr.status === "mismatch" ? "var(--danger)" : "var(--warning)" }}>
                        {vr.status === "order_mismatch" ? "⚠ " : "✗ "}{vr.suggestion}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })}

      <div style={{ marginTop:24, padding:"16px 20px", background:"rgba(0,188,212,0.07)",
        borderRadius:10, border:"1px solid rgba(0,188,212,0.2)", fontSize:"0.85rem" }}>
        <strong>✅ Done uploading?</strong> Go to the <strong>Application Form</strong> tab and submit.
      </div>
    </div>
  );
}

// ── Score Ring ─────────────────────────────────────────────
function ScoreRing({ score }) {
  const r = 50, circ = 2 * Math.PI * r;
  const offset = circ - (score / 100) * circ;
  const color  = score >= 80 ? "var(--success)" : score >= 60 ? "var(--warning)" : "var(--danger)";
  return (
    <div className="score-ring-wrap">
      <div className="score-ring">
        <svg width="120" height="120" viewBox="0 0 120 120">
          <circle cx="60" cy="60" r={r} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="10"/>
          <circle cx="60" cy="60" r={r} fill="none" stroke={color} strokeWidth="10"
            strokeDasharray={circ} strokeDashoffset={offset}
            strokeLinecap="round" transform="rotate(-90 60 60)"
            style={{ transition:"stroke-dashoffset 0.8s ease" }}/>
        </svg>
        <span className="score-ring-text" style={{ color }}>{score}</span>
      </div>
      <span style={{ fontSize:"0.8rem", color:"var(--text2)" }}>out of 100</span>
    </div>
  );
}

// ── Guidance Tab ───────────────────────────────────────────
function GuidanceTab({ guidance }) {
  if (!guidance) return <div className="loading-wrap"><div className="spinner"/></div>;
  return (
    <div style={{ maxWidth:800 }}>
      <div className="card mb-24">
        <h2 style={{ fontWeight:700, fontSize:"1.2rem", marginBottom:20 }}>📋 Step-by-Step Application Guide</h2>
        <ol className="steps-list">
          {guidance.steps?.map(s => (
            <li key={s.step} className="step-item">
              <div className="step-num">{s.step}</div>
              <div className="step-body">
                <h4>{s.title}</h4><p>{s.description}</p>
                {s.tips && <ul className="step-tips">{s.tips.map((t, i) => <li key={i}>{t}</li>)}</ul>}
                {s.documents && (
                  <div style={{ marginTop:8 }}>
                    {s.documents.map((d, i) => (
                      <span key={i} className="badge badge-info" style={{ marginRight:6, marginBottom:4 }}>📄 {d}</span>
                    ))}
                  </div>
                )}
              </div>
            </li>
          ))}
        </ol>
      </div>
      <div className="card">
        <h2 style={{ fontWeight:700, fontSize:"1.2rem", marginBottom:20 }}>📄 Document Checklist</h2>
        <ul className="doc-checklist">
          {guidance.documentChecklist?.map((item, i) => (
            <li key={i} className="doc-item">
              <div className="doc-icon">📋</div>
              <div className="doc-info">
                <h4>{item.document}</h4>
                <p>{item.description}</p>
                {item.tips?.map((t, ti) => <p key={ti} className="doc-tip">→ {t}</p>)}
              </div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
