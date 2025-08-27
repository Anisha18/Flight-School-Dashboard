const express = require("express");
const { createGroup, getGroups } = require("../controllers/groupController");
const router = express.Router();

router.post("/groups", createGroup);
router.get("/groups", getGroups);

<<<<<<< HEAD
module.exports = router;
=======
module.exports = router;
>>>>>>> origin/rahul
