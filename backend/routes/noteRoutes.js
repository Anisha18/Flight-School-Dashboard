const express = require("express");
const router = express.Router();
const notesController = require("../controllers/noteController");
// Notes routes
router.get("/:userId", notesController.getNote);
router.post("/:userId", notesController.addOrUpdateNote);

module.exports = router;
