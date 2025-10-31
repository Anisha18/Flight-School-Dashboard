const express = require("express");
const { body } = require("express-validator");
const { createUser } = require("../controllers/userController");
const { listStudents } = require("../controllers/userController");
const { getStudentById } = require("../controllers/userController");
const { updateStudentStatus } = require("../controllers/userController");

const router = express.Router();
// User routes
router.post(
  "/user",
  body("firstName").notEmpty().withMessage("First name required"),
  body("lastName").notEmpty().withMessage("Last name required"),
  body("email").isEmail().withMessage("Valid email required").normalizeEmail(),
  body("dob").isISO8601().toDate().withMessage("Valid date of birth required"),
  body("groupId").isMongoId().withMessage("Valid group required"),
  body("instructorId").isMongoId().withMessage("Valid instructor required"),
  createUser
);
// Student routes
router.get("/students", listStudents);
router.get("/students/:id", getStudentById);
router.patch("/:id/status", updateStudentStatus);

module.exports = router;
