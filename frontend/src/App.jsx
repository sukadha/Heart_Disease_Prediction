import { useState, useRef, useEffect } from "react";
import "./App.css";
import axios from 'axios';

// ─── CSV Parser ───────────────────────────────────────────────────────────────
function parseCSV(text) {
  const lines = text.trim().split("\n");
  const headers = lines[0].split(",").map((h) => h.trim().toLowerCase().replace(/\r/g, ""));
  return lines.slice(1).map((line) => {
    const values = line.split(",").map((v) => v.trim().replace(/\r/g, ""));
    const row = {};
    headers.forEach((h, i) => (row[h] = values[i] ?? ""));
    return row;
  });
}

// ─── Encode / Normalize helpers ───────────────────────────────────────────────
function norm(val, min, max) {
  if (max === min) return 0;
  return (parseFloat(val) - min) / (max - min);
}
function encodeChestPain(v) {
  const map = { "typical angina": 0, "atypical angina": 0.33, "non-anginal pain": 0.66, asymptomatic: 1 };
  return map[String(v).toLowerCase()] ?? 0.5;
}
function encodeECG(v) {
  const map = { normal: 0, "st-t wave abnormality": 0.5, "left ventricular hypertrophy": 1 };
  return map[String(v).toLowerCase()] ?? 0;
}
function encodeSlope(v) {
  const map = { upsloping: 0, flat: 0.5, downsloping: 1 };
  return map[String(v).toLowerCase()] ?? 0.5;
}
function encodeThal(v) {
  const map = { normal: 0, "fixed defect": 0.5, "reversible defect": 1 };
  return map[String(v).toLowerCase()] ?? 0;
}
function getStats(dataset) {
  const keys = ["age", "resting_bp", "cholesterol", "max_heart_rate", "oldpeak"];
  const stats = {};
  keys.forEach((k) => {
    const vals = dataset.map((r) => parseFloat(r[k])).filter((v) => !isNaN(v));
    stats[k] = { min: Math.min(...vals), max: Math.max(...vals) };
  });
  return stats;
}
function rowToVector(row, stats) {
  return [
    norm(row.age, stats.age.min, stats.age.max),
    String(row.gender).toLowerCase() === "male" ? 1 : 0,
    encodeChestPain(row.chest_pain_type),
    norm(row.resting_bp, stats.resting_bp.min, stats.resting_bp.max),
    norm(row.cholesterol, stats.cholesterol.min, stats.cholesterol.max),
    parseFloat(row.fasting_blood_sugar) === 1 ? 1 : 0,
    encodeECG(row.resting_ecg),
    norm(row.max_heart_rate, stats.max_heart_rate.min, stats.max_heart_rate.max),
    String(row.exercise_angina).toLowerCase() === "yes" ? 1 : 0,
    norm(row.oldpeak, stats.oldpeak.min, stats.oldpeak.max),
    encodeSlope(row.slope),
    encodeThal(row.thal),
  ];
}
function euclidean(a, b) {
  return Math.sqrt(a.reduce((sum, ai, i) => sum + (ai - b[i]) ** 2, 0));
}
function knnPredict(inputRow, dataset, k = 7) {
  const stats = getStats(dataset);
  const inputVec = rowToVector(inputRow, stats);
  const distances = dataset
    .map((row) => ({ dist: euclidean(inputVec, rowToVector(row, stats)), label: parseInt(row.heart_disease) }))
    .sort((a, b) => a.dist - b.dist);
  const topK = distances.slice(0, k);
  const diseaseCount = topK.filter((d) => d.label === 1).length;
  const confidence = Math.round((diseaseCount / k) * 100);
  const prediction = diseaseCount >= Math.ceil(k / 2) ? 1 : 0;
  return { prediction, confidence, diseaseCount, k };
}

// ─── Static data ──────────────────────────────────────────────────────────────
const FIELD_INFO = [
  { label: "Age (20–100)", desc: "Age of the individual in years." },
  { label: "Sex", desc: "Biological gender (Male / Female)." },
  { label: "Chest Pain", desc: "Type of chest pain experienced." },
  { label: "Resting BP", desc: "Blood pressure at rest (mmHg)." },
  { label: "Cholesterol", desc: "Total cholesterol level (mg/dl)." },
  { label: "Fasting Blood Sugar", desc: "Blood sugar > 120 mg/dl indicator." },
  { label: "Rest ECG", desc: "Electrocardiogram reading at rest." },
  { label: "Max Heart Rate", desc: "Max heart rate during exercise (bpm)." },
  { label: "Exercise Angina", desc: "Chest pain triggered by exercise." },
  { label: "Old Peak", desc: "ST depression induced by exercise." },
  { label: "Slope", desc: "Slope of the peak exercise ST segment." },
  { label: "Thal", desc: "Thalassemia type diagnosis." },
];

// ─── ECG Line ─────────────────────────────────────────────────────────────────
function ECGLine() {
  return (
    <div className="ecg-wrap">
      <svg className="ecg-svg" viewBox="0 0 600 50" preserveAspectRatio="none">
        <polyline
          className="ecg-line"
          points="0,25 60,25 80,25 90,8 100,42 110,3 120,47 130,25 180,25 240,25 260,8 270,42 280,3 290,47 300,25 360,25 380,8 390,42 400,3 410,47 420,25 480,25 500,8 510,42 520,3 530,47 540,25 600,25"
        />
      </svg>
    </div>
  );
}

// ─── Heart Icon ───────────────────────────────────────────────────────────────
function HeartIcon({ small }) {
  return (
    <svg className={small ? "heart-sm" : "heart-lg"} viewBox="0 0 100 90">
      <defs>
        <linearGradient id="hg" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#ff4d6d" />
          <stop offset="100%" stopColor="#8B0000" />
        </linearGradient>
      </defs>
      <path
        d="M50 85 C50 85 5 55 5 28 C5 14 16 5 28 5 C36 5 44 10 50 18 C56 10 64 5 72 5 C84 5 95 14 95 28 C95 55 50 85 50 85Z"
        fill="url(#hg)" stroke="#6B0000" strokeWidth="2"
      />
    </svg>
  );
}

// ─── LOGIN PAGE ───────────────────────────────────────────────────────────────
function LoginPage({ onEnter }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [shake, setShake] = useState(false);
  const [loading,setLoading] = useState(false);
  const [focused, setFocused] = useState("");

async function submit() {
  if (!name.trim() || !email.trim()) {
    setShake(true);
    setTimeout(() => setShake(false), 600);
    return;
  }

  setLoading(true); // ✅ now it works

  try {
    const res = await axios.post("http://localhost:3000/api/create", {
      name,
      email
    });

    console.log(res.data);

    onEnter(name.trim());

  } catch (error) {
    console.error(error.response?.data || error.message);
    alert(error.response?.data?.message || "Error saving user");
  } finally {
    setLoading(false); // ✅ stop loading
  }
}

  return (
    <div className="login-root">
      {/* Background overlay */}
      <div className="login-overlay" />
      <div className="login-scanlines" />

      {/* Floating particles */}
      <div className="particles">
        {[...Array(8)].map((_, i) => (
          <div key={i} className={`particle particle-${i + 1}`} />
        ))}
      </div>

      <div className={`login-card ${shake ? "shake" : ""}`}>
        {/* Card glow border */}
        <div className="card-glow" />

        {/* Header */}
        <div className="login-header">
          <div className="login-heart-wrap">
            <HeartIcon />
            <div className="heart-pulse-ring" />
          </div>
          <div className="login-title-wrap">
            <h1 className="login-title">Heart Disease</h1>
            <h1 className="login-title accent">Risk Prediction</h1>
            <p className="login-sub">Advanced KNN Cardiac Analysis System</p>
          </div>
        </div>

        <ECGLine />

        {/* Form */}
        <div className="login-form">
          <div className={`lf-group ${focused === "name" ? "lf-focused" : ""}`}>
            <span className="lf-icon">👤</span>
            <input
              className="lf-input"
              type="text"
              placeholder="Enter your full name"
              value={name}
              onFocus={() => setFocused("name")}
              onBlur={() => setFocused("")}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && submit()}
            />
            {name && <span className="lf-check">✓</span>}
          </div>

          <div className={`lf-group ${focused === "email" ? "lf-focused" : ""}`}>
            <span className="lf-icon">✉️</span>
            <input
              className="lf-input"
              type="email"
              placeholder="Enter your email address"
              value={email}
              onFocus={() => setFocused("email")}
              onBlur={() => setFocused("")}
              onChange={(e) => setEmail(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && submit()}
            />
            {email && <span className="lf-check">✓</span>}
          </div>

          <button className="lf-btn" onClick={submit}>
            <span className="lf-btn-text">Enter System</span>
            <span className="lf-btn-arrow">→</span>
            <span className="lf-btn-shine" />
          </button>
        </div>

        {/* <div className="login-footer">
          <span className="lock-icon">🔒</span>
          <span>Data processed locally — never transmitted or stored</span>
        </div> */}
      </div>
    </div>
  );
}

// ─── PREDICTION PAGE ──────────────────────────────────────────────────────────
function PredictionPage({ userName }) {
  const [dataset, setDataset] = useState(null);
  const [csvName, setCsvName] = useState("");
  const [csvErr, setCsvErr] = useState("");
  const [form, setForm] = useState({
    age: "", gender: "", chest_pain_type: "", resting_bp: "",
    cholesterol: "", fasting_blood_sugar: "", resting_ecg: "",
    max_heart_rate: "", exercise_angina: "", oldpeak: "", slope: "", thal: "",
  });
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [formErr, setFormErr] = useState("");
  const [dragOver, setDragOver] = useState(false);
  const fileRef = useRef();
  const resultRef = useRef();

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  function processFile(file) {
    if (!file) return;
    setCsvErr("");
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const rows = parseCSV(ev.target.result);
        if (!("heart_disease" in rows[0])) {
          setCsvErr("CSV missing required columns. Please upload the correct heart disease dataset.");
          return;
        }
        setDataset(rows);
        setCsvName(file.name);
        setResult(null);
      } catch {
        setCsvErr("Could not parse CSV. Please check the file format.");
      }
    };
    reader.readAsText(file);
  }

  function handleFile(e) { processFile(e.target.files[0]); }

  function handleDrop(e) {
    e.preventDefault();
    setDragOver(false);
    processFile(e.dataTransfer.files[0]);
  }

  function handlePredict() {
    if (Object.values(form).some((v) => v === "")) {
      setFormErr("Please fill in all 12 fields before running the prediction.");
      return;
    }
    if (!dataset) {
      setFormErr("Please upload your CSV dataset first.");
      return;
    }
    setFormErr("");
    setLoading(true);
    setResult(null);

    setTimeout(() => {
      const { prediction, confidence, diseaseCount, k } = knnPredict(form, dataset, 7);

      const riskLevel =
        prediction === 1
          ? confidence >= 71 ? "High" : "Moderate"
          : confidence <= 29 ? "Low" : "Moderate";

      const factors = [];
      if (parseFloat(form.age) > 55) factors.push(`Age ${form.age} — elevated age-related risk`);
      if (["Typical Angina", "Asymptomatic"].includes(form.chest_pain_type))
        factors.push(`${form.chest_pain_type} — high-risk chest pain pattern`);
      if (parseFloat(form.cholesterol) > 240)
        factors.push(`Elevated cholesterol: ${form.cholesterol} mg/dl (normal < 200)`);
      if (parseFloat(form.resting_bp) > 140)
        factors.push(`Hypertension detected: ${form.resting_bp} mmHg`);
      if (form.exercise_angina === "Yes")
        factors.push("Exercise-induced angina — significant cardiac marker");
      if (parseFloat(form.oldpeak) > 2)
        factors.push(`High ST depression (OldPeak): ${form.oldpeak}`);
      if (form.thal === "Reversible Defect")
        factors.push("Reversible thalassemia defect detected");
      if (form.slope === "Downsloping")
        factors.push("Downsloping ST segment — adverse indicator");
      if (form.fasting_blood_sugar === "1")
        factors.push("Fasting blood sugar > 120 mg/dl (diabetic range)");
      if (factors.length === 0)
        factors.push("No major isolated risk factors identified in input data");

      const rec =
        prediction === 1
          ? "Immediate cardiologist consultation is strongly advised. Lifestyle interventions (diet, monitored exercise, stress reduction) and medication review are recommended urgently."
          : "Maintain a heart-healthy lifestyle with routine checkups every 6–12 months. Monitor blood pressure and cholesterol. Regular moderate exercise and a balanced diet are key preventive strategies.";

      setResult({ prediction, confidence, riskLevel, factors, rec, diseaseCount, k });
      setLoading(false);
    }, 1600);
  }

  useEffect(() => {
    if (result && resultRef.current) {
      setTimeout(() => resultRef.current.scrollIntoView({ behavior: "smooth", block: "start" }), 200);
    }
  }, [result]);

  const rc = result
    ? result.riskLevel === "High" ? "#e74c3c"
      : result.riskLevel === "Moderate" ? "#e67e22"
      : "#27ae60"
    : "#888";

  return (
    <div className="pred-root">
      <div className="pred-overlay" />
      <div className="pred-scanlines" />

      {/* ── Header ── */}
      <header className="pred-header">
        <div className="pred-hdr-inner">
          <div className="pred-hdr-left">
            <HeartIcon small />
            <div>
              <h1 className="pred-hdr-title">Heart Disease Prediction System</h1>
              <p className="pred-hdr-sub">K-Nearest Neighbors · Dataset-Driven Analysis · 500 Records</p>
            </div>
          </div>
          <div className="pred-hdr-right">
            <div className="pred-user-chip">
              <span className="chip-dot active" />
              <span>👤 {userName}</span>
            </div>
            {dataset && (
              <div className="pred-ds-chip">
                <span className="chip-dot green" />
                <span>📊 {dataset.length} records</span>
              </div>
            )}
          </div>
        </div>
        <ECGLine />
      </header>

      {/* ── CSV Upload Zone ── */}
      <div className="csv-section">
        <div
          className={`csv-zone ${dragOver ? "drag-over" : ""} ${dataset ? "csv-loaded" : ""}`}
          onClick={() => fileRef.current.click()}
          onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
          onDragLeave={() => setDragOver(false)}
          onDrop={handleDrop}
        >
          <input ref={fileRef} type="file" accept=".csv" style={{ display: "none" }} onChange={handleFile} />

          <div className="csv-icon-wrap">
            <span className="csv-main-icon">{dataset ? "✅" : "📂"}</span>
            {dragOver && <div className="csv-drop-ring" />}
          </div>

          <div className="csv-text">
            {csvName ? (
              <>
                <strong className="csv-filename">{csvName}</strong>
                <span className="csv-meta">{dataset.length} patient records loaded successfully</span>
              </>
            ) : (
              <>
                <strong>Upload heart_disease_500.csv</strong>
                <span className="csv-meta">Click to browse or drag & drop your CSV file here</span>
                <span className="csv-hint">Path: C:\Users\koppa\Downloads\heart\src\</span>
              </>
            )}
          </div>

          <button
            className="csv-btn"
            onClick={(e) => { e.stopPropagation(); fileRef.current.click(); }}
          >
            {dataset ? "Re-upload CSV" : "Browse File"}
          </button>
        </div>
        {csvErr && <p className="csv-err">⚠ {csvErr}</p>}
      </div>

      {/* ── Main Layout ── */}
      <div className="pred-main">

        {/* Info Sidebar */}
        <aside className="info-panel">
          <h2 className="panel-title">
            <span className="panel-bar" />
            Field Reference
          </h2>
          <ul className="field-list">
            {FIELD_INFO.map((f, idx) => (
              <li key={f.label} className="field-item">
                <span className="field-num">{String(idx + 1).padStart(2, "0")}</span>
                <div className="field-content">
                  <strong>{f.label}</strong>
                  <span>{f.desc}</span>
                </div>
              </li>
            ))}
          </ul>
        </aside>

        {/* Form Panel */}
        <section className="form-panel">
          <h2 className="panel-title">
            <span className="panel-bar" />
            Patient Parameters
          </h2>

          <div className="form-grid">
            {/* Age */}
            <div className="fg">
              <label>Age <span className="req">*</span></label>
              <input type="number" placeholder="20 – 100" min={20} max={100}
                value={form.age} onChange={(e) => set("age", e.target.value)} />
            </div>

            {/* Sex */}
            <div className="fg">
              <label>Sex <span className="req">*</span></label>
              <select value={form.gender} onChange={(e) => set("gender", e.target.value)}>
                <option value="">Select gender</option>
                <option>Male</option>
                <option>Female</option>
              </select>
            </div>

            {/* Chest Pain */}
            <div className="fg">
              <label>Chest Pain Type <span className="req">*</span></label>
              <select value={form.chest_pain_type} onChange={(e) => set("chest_pain_type", e.target.value)}>
                <option value="">Select type</option>
                <option>Typical Angina</option>
                <option>Atypical Angina</option>
                <option>Non-Anginal Pain</option>
                <option>Asymptomatic</option>
              </select>
            </div>

            {/* Resting BP */}
            <div className="fg">
              <label>Resting BP <span className="unit">(mmHg)</span> <span className="req">*</span></label>
              <input type="number" placeholder="e.g. 130"
                value={form.resting_bp} onChange={(e) => set("resting_bp", e.target.value)} />
            </div>

            {/* Cholesterol */}
            <div className="fg">
              <label>Cholesterol <span className="unit">(mg/dl)</span> <span className="req">*</span></label>
              <input type="number" placeholder="e.g. 220"
                value={form.cholesterol} onChange={(e) => set("cholesterol", e.target.value)} />
            </div>

            {/* Fasting Blood Sugar */}
            <div className="fg">
              <label>Fasting Blood Sugar <span className="req">*</span></label>
              <select value={form.fasting_blood_sugar} onChange={(e) => set("fasting_blood_sugar", e.target.value)}>
                <option value="">Select</option>
                <option value="1">Yes (greater than 120 mg/dl)</option>
                <option value="0">No (120 mg/dl or below)</option>
              </select>
            </div>

            {/* Rest ECG */}
            <div className="fg">
              <label>Resting ECG <span className="req">*</span></label>
              <select value={form.resting_ecg} onChange={(e) => set("resting_ecg", e.target.value)}>
                <option value="">Select result</option>
                <option>Normal</option>
                <option>ST-T Wave Abnormality</option>
                <option>Left Ventricular Hypertrophy</option>
              </select>
            </div>

            {/* Max HR */}
            <div className="fg">
              <label>Max Heart Rate <span className="unit">(bpm)</span> <span className="req">*</span></label>
              <input type="number" placeholder="e.g. 150"
                value={form.max_heart_rate} onChange={(e) => set("max_heart_rate", e.target.value)} />
            </div>

            {/* Exercise Angina */}
            <div className="fg">
              <label>Exercise Angina <span className="req">*</span></label>
              <select value={form.exercise_angina} onChange={(e) => set("exercise_angina", e.target.value)}>
                <option value="">Select</option>
                <option>Yes</option>
                <option>No</option>
              </select>
            </div>

            {/* Old Peak */}
            <div className="fg">
              <label>Old Peak <span className="unit">(ST depression)</span> <span className="req">*</span></label>
              <input type="number" step="0.1" placeholder="e.g. 1.5"
                value={form.oldpeak} onChange={(e) => set("oldpeak", e.target.value)} />
            </div>

            {/* Slope */}
            <div className="fg">
              <label>ST Slope <span className="req">*</span></label>
              <select value={form.slope} onChange={(e) => set("slope", e.target.value)}>
                <option value="">Select slope</option>
                <option>Upsloping</option>
                <option>Flat</option>
                <option>Downsloping</option>
              </select>
            </div>

            {/* Thal */}
            <div className="fg">
              <label>Thalassemia <span className="req">*</span></label>
              <select value={form.thal} onChange={(e) => set("thal", e.target.value)}>
                <option value="">Select type</option>
                <option>Normal</option>
                <option>Fixed Defect</option>
                <option>Reversible Defect</option>
              </select>
            </div>
          </div>

          {formErr && <p className="form-err">⚠ {formErr}</p>}

          <button
            className={`predict-btn ${loading ? "is-loading" : ""}`}
            onClick={handlePredict}
            disabled={loading}
          >
            {loading ? (
              <>
                <span className="spin" />
                <span>Analyzing Patient Data…</span>
              </>
            ) : (
              <>
                <HeartIcon small />
                <span>Predict Heart Disease Risk</span>
              </>
            )}
            <span className="btn-shine" />
          </button>
        </section>
      </div>

      {/* ── Result Section ── */}
      {result && (
        <div ref={resultRef} className="result-section" style={{ "--rc": rc }}>

          {/* Verdict Row */}
          <div className="result-top">
            <div className={`verdict-icon ${result.prediction === 1 ? "v-danger" : "v-safe"}`}>
              {result.prediction === 1 ? "⚠" : "✓"}
            </div>
            <div className="verdict-text">
              <h2 className="verdict-title" style={{ color: rc }}>
                {result.prediction === 1 ? "Heart Disease Detected" : "No Heart Disease Detected"}
              </h2>
              <p className="verdict-sub">
                {result.diseaseCount} of {result.k} nearest neighbors had heart disease
                &nbsp;·&nbsp; {dataset.length} training records analyzed
              </p>
            </div>

            {/* Confidence Ring */}
            <div className="conf-ring">
              <svg viewBox="0 0 80 80" width="80" height="80">
                <circle cx="40" cy="40" r="30" fill="none" stroke="rgba(255,255,255,0.15)" strokeWidth="7" />
                <circle
                  cx="40" cy="40" r="30" fill="none"
                  stroke={rc} strokeWidth="7" strokeLinecap="round"
                  strokeDasharray={`${2 * Math.PI * 30}`}
                  strokeDashoffset={`${2 * Math.PI * 30 * (1 - result.confidence / 100)}`}
                  transform="rotate(-90 40 40)"
                  style={{ transition: "stroke-dashoffset 1.2s ease" }}
                />
                <text x="40" y="36" textAnchor="middle" fontSize="14"
                  fontWeight="800" fill={rc} fontFamily="Georgia, serif">
                  {result.confidence}%
                </text>
                <text x="40" y="50" textAnchor="middle" fontSize="7"
                  fill="rgba(255,255,255,0.6)" fontFamily="Georgia, serif">
                  CONF
                </text>
              </svg>
            </div>
          </div>

          {/* Risk Bar */}
          <div className="risk-bar-row">
            <span className="risk-bar-label">Risk Level</span>
            <div className="risk-bar-track">
              <div className="risk-bar-fill" style={{
                width: result.riskLevel === "High" ? "88%" : result.riskLevel === "Moderate" ? "52%" : "18%",
                background: `linear-gradient(90deg, ${rc}66, ${rc})`
              }} />
            </div>
            <span className="risk-badge" style={{ color: rc, borderColor: `${rc}66` }}>
              {result.riskLevel} Risk
            </span>
          </div>

          {/* Detail Grid */}
          <div className="result-detail-grid">
            <div className="detail-box">
              <h3 className="detail-box-title">
                <span>⚡</span> Key Risk Factors
              </h3>
              <ul className="factors">
                {result.factors.map((f, i) => (
                  <li key={i}>
                    <span className="factor-dot" style={{ background: rc }} />
                    {f}
                  </li>
                ))}
              </ul>
            </div>
            <div className="detail-box">
              <h3 className="detail-box-title">
                <span>💊</span> Clinical Recommendation
              </h3>
              <p className="rec-text">{result.rec}</p>
              <div className="rec-stats">
                <div className="rec-stat">
                  <span className="rs-val" style={{ color: rc }}>{result.confidence}%</span>
                  <span className="rs-lbl">Model Confidence</span>
                </div>
                <div className="rec-stat">
                  <span className="rs-val" style={{ color: rc }}>{result.k}</span>
                  <span className="rs-lbl">Neighbors Used</span>
                </div>
                <div className="rec-stat">
                  <span className="rs-val" style={{ color: rc }}>{dataset.length}</span>
                  <span className="rs-lbl">Training Records</span>
                </div>
              </div>
            </div>
          </div>

          <p className="result-disclaimer">
            ⚕️ This prediction uses K-Nearest Neighbors analysis on your uploaded dataset. It is not a substitute for professional medical diagnosis. Please consult a qualified cardiologist for proper evaluation.
          </p>
        </div>
      )}
    </div>
  );
}

// ─── ROOT ─────────────────────────────────────────────────────────────────────
export default function App() {
  const [user, setUser] = useState(null);
  return user ? <PredictionPage userName={user} /> : <LoginPage onEnter={setUser} />;
}