const Group = require("../models/groupModel");
const User = require("../models/userModel");

exports.createGroup = async (req, res) => {
  try {
    const name = (req.body.name || "").trim();
    if (!name)
      return res.status(400).json({ message: "Group name is required" });
    // duplicate guard (case-insensitive)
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
    const { groupName, groupId } = req.query; // Optional query param for filtering

    let query = {};

    if (groupId) {
      query.groups = groupId; // filter by ID
    } else if (groupName) {
      const group = await Group.findOne({ name: groupName }).select("_id");
      if (!group) return res.json([]);
      query.groups = group._id;
    }

    // Fetch users with optional filtering
    const users = await User.find({ ...query, enabled: true })
      .select("firstName lastName email groups")
      .populate("groups", "name _id") // Only include group name
      .sort({ lastName: 1, firstName: 1 }) // Optional: sort alphabetically
      .lean();

    // Map result to include only required fields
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

exports.updateGroup = async (req, res) => {
  try {
    const { groupId } = req.params; // Group ID from URL
    const { name } = req.body; // New group name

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

exports.removeUserFromGroup = async (req, res) => {
  try {
    const { userId, groupId } = req.params;

    const user = await User.findByIdAndUpdate(
      userId,
      { $pull: { groups: groupId } }, // remove group from array
      { new: true }
    ).populate("groups", "name");

    if (!user) return res.status(404).json({ message: "User not found" });

    res.json(user);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to remove user from group" });
  }
};

exports.deleteGroupAndCleanup = async (req, res) => {
  try {
    const { groupId } = req.params;

    // Remove the group ref from all users
    const pullRes = await User.updateMany(
      { groups: groupId },
      { $pull: { groups: groupId } }
    );

    // Delete the group document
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

exports.getUnassignedUsers = async (req, res) => {
  try {
    // Find users where groups array is empty
    const users = await User.find({ groups: { $size: 0 }, enabled: true })
      .select("firstName lastName email groups")
      .sort({ lastName: 1, firstName: 1 })
      .lean();

    const result = users.map((u) => ({
      _id: u._id,
      firstName: u.firstName,
      lastName: u.lastName,
      groups: [], // explicitly empty
    }));

    res.json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to fetch unassigned users" });
  }
};
