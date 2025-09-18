const StudentNote = require("../models/StudentNote");


exports.getNote = async (req, res) => {
  try {
    const { userId } = req.params;
    const note = await StudentNote.findOne({ user: userId })
      .sort({ updatedAt: -1 }) // get the latest if somehow multiple exist
      .lean();

    if (!note) return res.json(null); // no note yet
    res.json(note);
  } catch (err) {
    console.error("Error fetching note:", err);
    res.status(500).json({ message: "Server error while fetching note" });
  }
};

// Create or update the single note for a student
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
