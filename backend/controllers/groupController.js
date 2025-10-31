const Group = require("../models/groupModel");
const User = require("../models/userModel");
// Create a new group
exports.createGroup = async (req, res) => {
  try {
    const name = (req.body.name || "").trim();
    if (!name)
      return res.status(400).json({ message: "Group name is required" });
    
    const dup = await Group.findOne({ name })
      .collation({ locale: "en", strength: 2 })
      .lean();
    if (dup)
      return res.status(409).json({ message: "Group name already exists" });

    const saved = await new Group({ name }).save();
    res
      .status(201)
      .json({ _id: saved._id, name: saved.name, createdAt: saved.createdAt });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to create group" });
  }
};
// Get all groups
exports.getAllGroups = async (req, res) => {
  try {
    const groups = await Group.find().select("name _id").lean();
    res.json(groups);
  } catch (err) {
    res.status(500).json({ message: "Failed to fetch groups" });
  }
};
// Get users with their groups, with optional filtering
exports.getUsersWithGroups = async (req, res) => {
  try {
    const { groupName, groupId } = req.query; 

    let query = {};

    if (groupId) {
      query.groups = groupId; 
    } else if (groupName) {
      const group = await Group.findOne({ name: groupName }).select("_id");
      if (!group) return res.json([]);
      query.groups = group._id;
    }

    
    const users = await User.find({ ...query, enabled: true })
      .select("firstName lastName email groups")
      .populate("groups", "name _id") 
      .sort({ lastName: 1, firstName: 1 }) 
      .lean();

    
    const result = users.map((u) => ({
      _id: u._id,
      firstName: u.firstName,
      lastName: u.lastName,
      groups: u.groups?.map((g) => g.name) || [],
    }));

    res.json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to fetch users with groups" });
  }
};
// Update group name
exports.updateGroup = async (req, res) => {
  try {
    const { groupId } = req.params; 
    const { name } = req.body; 

    
    const updatedGroup = await Group.findByIdAndUpdate(
      groupId,
      { name },
      { new: true, runValidators: true } 
    );

    if (!updatedGroup) {
      return res.status(404).json({ message: "Group not found" });
    }

    res.json(updatedGroup);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to update group name" });
  }
};
// Add user to group
exports.addUserToGroup = async (req, res) => {
  try {
    const { userId, groupId } = req.params;

    const user = await User.findByIdAndUpdate(
      userId,
      { $addToSet: { groups: groupId } }, // prevent duplicates
      { new: true }
    ).populate("groups", "name");

    if (!user) return res.status(404).json({ message: "User not found" });

    res.json(user);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to add user to group" });
  }
};
// Remove user from group
exports.removeUserFromGroup = async (req, res) => {
  try {
    const { userId, groupId } = req.params;

    const user = await User.findByIdAndUpdate(
      userId,
      { $pull: { groups: groupId } }, 
      { new: true }
    ).populate("groups", "name");

    if (!user) return res.status(404).json({ message: "User not found" });

    res.json(user);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to remove user from group" });
  }
};
// Delete group and clean up references
exports.deleteGroupAndCleanup = async (req, res) => {
  try {
    const { groupId } = req.params;

    
    const pullRes = await User.updateMany(
      { groups: groupId },
      { $pull: { groups: groupId } }
    );

   
    const delRes = await Group.deleteOne({ _id: groupId });

    if (delRes.deletedCount === 0) {
      return res.status(404).json({ message: "Group not found" });
    }

    return res.json({
      ok: true,
      removedFromUsers: pullRes.modifiedCount || 0,
      deletedGroupId: groupId,
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: "Failed to delete group" });
  }
};
// Get users not assigned to any group
exports.getUnassignedUsers = async (req, res) => {
  try {
    
    const users = await User.find({ groups: { $size: 0 }, enabled: true })
      .select("firstName lastName email groups")
      .sort({ lastName: 1, firstName: 1 })
      .lean();

    const result = users.map((u) => ({
      _id: u._id,
      firstName: u.firstName,
      lastName: u.lastName,
      groups: [], 
    }));

    res.json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to fetch unassigned users" });
  }
};
