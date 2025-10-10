require("dotenv").config();
const express = require("express");
const mongoose = require("mongoose");
const dotenv = require("dotenv");
const cors = require("cors");
const os = require("os");
const fileUpload = require("express-fileupload");
const userRoutes = require("./routes/user");
const groupRoutes = require("./routes/groups");
const noteRoutes = require("./routes/noteRoutes");
const instructorRoutes = require("./routes/instructors");
const courseRoutes = require("./routes/course");
const mediaRoutes = require("./routes/mediaRoutes"); // NEW
const errorHandler = require("./middlewares/errorHandler");
const { ensureBucket } = require("./utils/minioUpload"); // NEW
dotenv.config(); // Load .env variables

const app = express();
const PORT = process.env.PORT || 3001;
// Parsers & middleware
app.use(express.json({ limit: "25mb" })); // bumped limit
app.use(cors());
// Enable server-side file upload (temp files -> stream to MinIO)
app.use(
  fileUpload({
    useTempFiles: true,
    tempFileDir: os.tmpdir(),
    createParentPath: true,
    limits: { fileSize: 1024 * 1024 * 1024 }, // 1GB
  })
);
// MongoDB Connection with Mongoose
mongoose
  .connect(process.env.MONGO_URI, {
    useNewUrlParser: true,
    useUnifiedTopology: true,
  })
  .then(() => console.log("Connected to MongoDB via Mongoose"))
  .catch((err) => {
    console.error("MongoDB connection error:", err);
    process.exit(1);
  });

// Routes
app.use("/api", userRoutes);
app.use("/api", groupRoutes);
app.use("/api", instructorRoutes);
app.use("/api/notes", noteRoutes);
app.use("/api/course", courseRoutes);
app.use("/api", mediaRoutes); // NEW: POST /api/media/upload
// Default route
app.get("/", (req, res) => {
  res.send("Welcome to Aviation Academy Backend!");
});

// Error middleware
app.use(errorHandler);
// Ensure MinIO bucket on boot
ensureBucket().catch((err) => {
  console.error("MinIO bucket init failed:", err);
});
app.listen(PORT, () => {
  console.log(`🚀 Server running at http://localhost:${PORT}`);
});
