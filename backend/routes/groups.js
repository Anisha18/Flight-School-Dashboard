const express = require("express");
const {
  createGroup,
  getAllGroups,
  getUsersWithGroups,
  updateGroup,
  getGroupsWithCounts,        
} = require("../controllers/groupController");

const router = express.Router();

router.post("/groups", createGroup);
router.get("/groups", getAllGroups);
router.get("/groups/with-counts", getGroupsWithCounts);  
router.get("/users-with-groups", getUsersWithGroups);
router.put("/groups/:groupId", updateGroup);

module.exports = router;
