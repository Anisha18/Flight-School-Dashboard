const express = require("express");
const mongoose = require("mongoose");
const dotenv = require("dotenv");
const userRoutes = require("./routes/user");
const groupRoutes = require("./routes/groups");
const noteRoutes = require("./routes/noteRoutes")
const instructorRoutes = require("./routes/instructors");
const errorHandler = require("./middlewares/errorHandler");
const cors = require("cors");
const courseRoutes = require("./routes/course");

dotenv.config(); // Load .env variables

const app = express();
const PORT = process.env.PORT || 3001;
app.use(express.json());
app.use(cors());

// MongoDB Connection with Mongoose
mongoose
  .connect(process.env.MONGO_URI, {
    useNewUrlParser: true,
    useUnifiedTopology: true,
  })
  .then(() => console.log("Connected to MongoDB via Mongoose"))
  .catch((err) => {
    console.error("MongoDB connection error:", err);
    process.exit(1); // Exit app if DB connection fails
  });

// Routes
// merged studentRoutes into userRoutes
app.use("/api", userRoutes);
app.use("/api", groupRoutes);
app.use("/api", instructorRoutes);
app.use("/api/notes", noteRoutes);
app.use("/api/course", courseRoutes);

// Default route
app.get("/", (req, res) => {
  res.send("Welcome to Aviation Academy Backend!");
});

// Error middleware
app.use(errorHandler);

app.listen(PORT, () => {
  console.log(`🚀 Server running at http://localhost:${PORT}`);
});