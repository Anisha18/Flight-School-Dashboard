require("dotenv").config();
const express = require("express");
const mongoose = require("mongoose");
const helmet = require("helmet");
const PORT = process.env.PORT || 3001;
const cors = require("cors");
//const rateLimit = require("express-rate-limit");

const groupRoutes = require("./routes/groups");
const instructorRoutes = require("./routes/instructors");
const userRoutes = require("./routes/user");

const app = express();

app.use(helmet());
app.use(cors({ origin:"http://localhost:3000"}));
//app.use(cors());

app.use(express.json({ limit: "10kb" }));
//app.use(rateLimit({ windowMs: 60 * 1000, max: 60 }));

app.use("/api", groupRoutes);
app.use("/api", instructorRoutes);
app.use("/api", userRoutes);

// MongoDB Connection with Mongoose
mongoose.connect(process.env.MONGO_URI, {
  useNewUrlParser: true,
  useUnifiedTopology: true,
})
.then(() => console.log('Connected to MongoDB via Mongoose'))
.catch((err) => {
  console.error('MongoDB connection error:', err);
  process.exit(1); // Exit app if DB connection fails
});
 
app.listen(PORT, () => {
  console.log(`🚀 Server running at http://localhost:${PORT}`);
});

