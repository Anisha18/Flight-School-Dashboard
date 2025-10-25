const express = require("express");
const {
  createInstructor,
  getInstructors,
} = require("../controllers/instructorController");
const router = express.Router();

router.post("/instructors", createInstructor);
router.get("/instructors", getInstructors);

module.exports = router;
