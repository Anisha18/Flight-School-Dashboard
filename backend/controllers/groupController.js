// controllers/groupController.js
const Group = require("../models/groupModel");
const User = require("../models/userModel");

// POST /api/groups
exports.createGroup = async (req, res) => {
  try {
    const name = (req.body.name || "").trim();
    const description = (req.body.description || "").trim();
    if (!name) return res.status(400).json({ message: "Name required" });

    const saved = await new Group({ name, description }).save();
    res.status(201).json({ _id: saved._id, name: saved.name, description: saved.description });
  } catch (err) {
    // duplicate name (covers unique index w/ collation)
    if (err && err.code === 11000) {
      return res.status(409).json({ message: "Group name already exists" });
    }
    console.error("createGroup error:", err);
    res.status(500).json({ message: "Failed to create group" });
  }
};

// GET /api/groups -> [{ _id, name }]
exports.getAllGroups = async (_req, res) => {
  try {
    const groups = await Group.find()
      .select("name _id")
      .collation({ locale: "en", strength: 2 })   // case-insensitive sort
      .sort({ name: 1 })
      .lean();
    res.json(groups);
  } catch (err) {
    console.error("getAllGroups error:", err);
    res.status(500).json({ message: "Failed to fetch groups" });
  }
};

exports.getUsersWithGroups = async (req, res) => {
  try {
    const { groupName } = req.query; // Optional query param for filtering

    let query = {};

    if (groupName) {
      // Find the group document by name
      const group = await Group.findOne({ name: groupName }).select("_id");
      if (!group) {
        // If group not found, return empty list
        return res.json([]);
      }
      query.groups = group._id; // Filter users by this group ID
    }

    // Fetch users with optional filtering
    const users = await User.find(query)
      .select("firstName lastName groups")
      .populate("groups", "name -_id") // Only include group name
      .sort({ lastName: 1, firstName: 1 }) // Optional: sort alphabetically
      .lean();

    // Map result to include only required fields
    const result = users.map(u => ({
      firstName: u.firstName,
      lastName: u.lastName,
      groups: u.groups?.map(g => g.name) || []
    }));

    res.json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to fetch users with groups" });
  }
};

exports.updateGroup = async (req, res) => {
  try {
    const { groupId } = req.params;       // Group ID from URL
    const { name } = req.body;             // New group name

    // Find the group by ID and update only the name
    const updatedGroup = await Group.findByIdAndUpdate(
      groupId,
      { name },
      { new: true, runValidators: true } // return updated doc and validate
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

exports.addUserToGroup = async (req, res) => {
  try {
    const { userId, groupId } = req.params;

    const user = await User.findByIdAndUpdate(
      userId,
      { $addToSet: { groups: groupId } }, // ✅ prevent duplicates
      { new: true }
    ).populate("groups", "name");

    if (!user) return res.status(404).json({ message: "User not found" });

    res.json(user);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to add user to group" });
  }
};

exports.removeUserFromGroup = async (req, res) => {
  try {
    const { userId, groupId } = req.params;

    const user = await User.findByIdAndUpdate(
      userId,
      { $pull: { groups: groupId } }, // ✅ remove group from array
      { new: true }
    ).populate("groups", "name");

    if (!user) return res.status(404).json({ message: "User not found" });

    res.json(user);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to remove user from group" });
  }
};