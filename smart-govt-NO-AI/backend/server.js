const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
require("dotenv").config();

const app = express();
app.use(cors());
app.use(express.json());

// ── Routes ──────────────────────────────────────────────
app.use("/api/auth",        require("./routes/authRoutes"));
app.use("/api/schemes",     require("./routes/schemeRoutes"));
app.use("/api/application", require("./routes/applicationRoutes"));
app.use("/api/validate",    require("./routes/validationRoutes"));
app.use("/api/guidance",    require("./routes/guidanceRoutes"));
app.use("/api/pdf",         require("./routes/pdfRoutes"));
app.use("/api/admin",       require("./routes/adminRoutes"));
app.use("/api/document",    require("./routes/documentRoutes"));

app.get("/", (req, res) => res.json({ message: "Smart Govt API Running ✅" }));

const PORT = process.env.PORT || 5000;
const MONGO_URI = process.env.MONGO_URI || "mongodb://127.0.0.1:27017/smartgovt";

mongoose
  .connect(MONGO_URI)
  .then(() => {
    console.log("✅ MongoDB Connected");
    app.listen(PORT, () => console.log(`🚀 Server running on port ${PORT}`));
  })
  .catch((err) => console.log("❌ DB Error:", err));
