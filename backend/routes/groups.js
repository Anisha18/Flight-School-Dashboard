const express = require("express");
const {
  createGroup,
  getAllGroups,
  getUsersWithGroups,
  updateGroup,
  addUserToGroup,
  removeUserFromGroup,
  deleteGroupAndCleanup,
  getUnassignedUsers,
} = require("../controllers/groupController");
const router = express.Router();
//Groups routes
router.post("/groups", createGroup); 
router.get("/groups", getAllGroups); 
router.get("/users-with-groups", getUsersWithGroups); 
router.put("/groups/:groupId", updateGroup); n
router.put("/groups/:groupId/users/:userId", addUserToGroup);
router.delete("/groups/:groupId/users/:userId", removeUserFromGroup);
router.delete("/groups/:groupId", deleteGroupAndCleanup);
router.get("/groups/unassigned-users", getUnassignedUsers); 

module.exports = router;
