require("dotenv").config();
const express = require("express");
const mongoose = require("mongoose");
const helmet = require("helmet");
const cors = require("cors");
//const rateLimit = require("express-rate-limit");

const groupRoutes = require("./routes/groups");
const instructorRoutes = require("./routes/instructors");
const userRoutes = require("./routes/user");

const app = express();

app.use((req, res, next) => {
  console.log("Incoming Origin:", req.headers.origin);
  next();
});

app.use(helmet());
app.use(cors({ origin: process.env.FRONTEND_ORIGIN || "http://192.168.56.1:3000" }));
//app.use(cors());

app.use(express.json({ limit: "10kb" }));
//app.use(rateLimit({ windowMs: 60 * 1000, max: 60 }));

app.use("/api", groupRoutes);
app.use("/api", instructorRoutes);
app.use("/api", userRoutes);

mongoose.connect(process.env.MONGO_URI)
  .then(() => {
    console.log("MongoDB connected");
    app.listen(process.env.PORT || 4000, () =>
      console.log(`Server running on port ${process.env.PORT || 4000}`)
    );
  })
  .catch(err => {
    console.error("MongoDB connection error", err);
    process.exit(1);
  });

