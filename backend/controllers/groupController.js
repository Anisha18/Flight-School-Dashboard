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

// GET /api/groups/with-counts -> [{ _id, name, count }]
exports.getGroupsWithCounts = async (_req, res) => {
  try {
    const rows = await Group.aggregate([
      { $sort: { name: 1 } },
      {
        $lookup: {
          from: "user",                 
          localField: "_id",
          foreignField: "group",
          as: "u"
        }
      },
      { $addFields: { count: { $size: "$u" } } },
      { $project: { _id: 1, name: 1, count: 1 } }
    ]);
    res.json(rows);
  } catch (err) {
    console.error("getGroupsWithCounts error:", err);
    res.status(500).json({ message: "Failed to fetch group counts" });
  }
};

// GET /api/users-with-groups?groupName=...
exports.getUsersWithGroups = async (req, res) => {
  try {
    const { groupName } = req.query;
    const query = {};

    if (groupName) {
      const g = await Group.findOne({ name: groupName })
        .collation({ locale: "en", strength: 2 }) // match index collation
        .select("_id");
      if (!g) return res.json([]);
      query.group = g._id;
    }

    // Fetch users with optional filtering
    const users = await User.find(query)
      .select("firstName lastName group")
      .populate("group", "name -_id") // Only include group name
      .sort({ lastName: 1, firstName: 1 }) // Optional: sort alphabetically
      .lean();

    // Map result to include only required fields
    res.json(users.map(u => ({
      firstName: u.firstName,
      lastName: u.lastName,
      groupName: u.group?.name || null
    })));
  } catch (err) {
    console.error("getUsersWithGroups error:", err);
    res.status(500).json({ message: "Failed to fetch users with groups" });
  }
};

// PUT /api/groups/:groupId
exports.updateGroup = async (req, res) => {
  try {
    const { groupId } = req.params;             // Group ID from URL
    const name = (req.body.name || "").trim(); // New group name
    if (!name) return res.status(400).json({ message: "Name required" });
    
    // Find the group by ID and update only the name
    const updated = await Group.findByIdAndUpdate(
      groupId,
      { name },
      { new: true, runValidators: true } // return updated doc and validate
    ).select("_id name");

    if (!updated) return res.status(404).json({ message: "Group not found" });
    res.json(updated);
  } catch (err) {
    if (err && err.code === 11000) {
      return res.status(409).json({ message: "Group name already exists" });
    }
    console.error("updateGroup error:", err);
    res.status(500).json({ message: "Failed to update group name" });
  }
};
