const StudentNote = require("../models/StudentNote");
// Get note for a specific user
exports.getNote = async (req, res) => {
  try {
    const { userId } = req.params;
    const note = await StudentNote.findOne({ user: userId })
      .sort({ updatedAt: -1 }) 
      .lean();

    if (!note) return res.json(null); 
    res.json(note);
  } catch (err) {
    console.error("Error fetching note:", err);
    res.status(500).json({ message: "Server error while fetching note" });
  }
};

// Add or update note for a specific user
exports.addOrUpdateNote = async (req, res) => {
  try {
    const { userId } = req.params;
    const { content, authorId } = req.body;

    const note = await StudentNote.findOneAndUpdate(
      { user: userId },
      { content, author: authorId },
      { new: true, upsert: true }
    );

    res.json(note);
  } catch (err) {
    console.error("Error saving note:", err);
    res.status(500).json({ message: "Server error while saving note" });
  }
};
