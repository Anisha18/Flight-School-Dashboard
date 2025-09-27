const express = require("express");
const {
  createGroup,
  getAllGroups,
  getUsersWithGroups,
  updateGroup,
  addUserToGroup,
  removeUserFromGroup,
  deleteGroupAndCleanup,
  getUnassignedUsers
} = require("../controllers/groupController");
const router = express.Router();

router.post("/groups", createGroup);           // Create a group
router.get("/groups", getAllGroups);           // Get all groups (for filter tiles)
router.get("/users-with-groups", getUsersWithGroups); // Get users with their groups
router.put("/groups/:groupId", updateGroup);   // Update group name/description
router.put("/groups/:groupId/users/:userId", addUserToGroup);
router.delete("/groups/:groupId/users/:userId", removeUserFromGroup);
router.delete("/groups/:groupId", deleteGroupAndCleanup);
router.get("/groups/unassigned-users", getUnassignedUsers); // Users without any group

module.exports = router;