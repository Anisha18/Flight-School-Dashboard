const Group = require("../models/groupModel");

exports.createGroup = async (req, res) => {
  try {
    const group = new Group({ name: req.body.name, description: req.body.description });
    const saved = await group.save();
    res.status(201).json(saved);
  } catch (err) {
    res.status(500).json({ message: "Failed to create group" });
  }
};

exports.getGroups = async (req, res) => {
  try {
    const groups = await Group.find().select("_id name").lean();
    res.json(groups);
  } catch (err) {
    res.status(500).json({ message: "Failed to fetch groups" });
  }
};
