const express = require("express");
const mongoose = require("mongoose");
const dotenv = require("dotenv");
const studentRoutes = require("./routes/students");
const userRoutes = require("./routes/user");
const groupRoutes = require("./routes/groups");
const instructorRoutes = require("./routes/instructors");
const errorHandler = require("./middlewares/errorHandler");
const cors = require("cors");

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
app.use("/api/students", studentRoutes);
app.use("/api", groupRoutes);
app.use("/api", instructorRoutes);
app.use("/api", userRoutes);

// Default route
app.get("/", (req, res) => {
  res.send("Welcome to Aviation Academy Backend!");
});

// Error middleware
app.use(errorHandler);

app.listen(PORT, () => {
  console.log(`🚀 Server running at http://localhost:${PORT}`);
});
