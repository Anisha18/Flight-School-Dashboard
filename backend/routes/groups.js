const express = require("express");
const { createGroup, getAllGroups, getUsersWithGroups, updateGroup } = require("../controllers/groupController");
const router = express.Router();

router.post("/groups", createGroup);           // Create a group
router.get("/groups", getAllGroups);           // Get all groups (for filter tiles)
router.get("/users-with-groups", getUsersWithGroups); // Get users with their groups
router.put("/groups/:groupId", updateGroup);   // Update group name/description

module.exports = router;