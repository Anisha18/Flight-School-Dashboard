const Group = require("../models/groupModel");
const User = require("../models/userModel");

exports.createGroup = async (req, res) => {
  try {
    const group = new Group({ name: req.body.name, description: req.body.description });
    const saved = await group.save();
    res.status(201).json(saved);
  } catch (err) {
    res.status(500).json({ message: "Failed to create group" });
  }
};

exports.getAllGroups = async (req, res) => {
  try {
    const groups = await Group.find().select("name _id").lean();
    res.json(groups);
  } catch (err) {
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
      query.group = group._id; // Filter users by this group ID
    }

    // Fetch users with optional filtering
    const users = await User.find(query)
      .select("firstName lastName group")
      .populate("group", "name -_id") // Only include group name
      .sort({ lastName: 1, firstName: 1 }) // Optional: sort alphabetically
      .lean();

    // Map result to include only required fields
    const result = users.map(u => ({
      firstName: u.firstName,
      lastName: u.lastName,
      groupName: u.group?.name || null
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