const User = require("../models/userModel");
const ExamRecord = require("../models/examRecordModel");
const Exam = require("../models/examModel");
const QuestionRecord = require("../models/questionRecordModel");
const Question = require("../models/questionModel");
const { validationResult } = require("express-validator");

// ---- Create User ----
exports.createUser = async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty())
    return res.status(400).json({ message: "Invalid input", errors: errors.array() });

  const { firstName, lastName, email, dob, groupId, instructorId } = req.body;
  try {
    const exists = await User.findOne({ email }).lean();
    if (exists) return res.status(409).json({ message: "Email already exists" });

    const user = new User({
      firstName,
      lastName,
      email,
      dob,
      group: groupId,
      instructor: instructorId
    });
    const saved = await user.save();

    res.status(201).json({
      id: saved._id,
      firstName: saved.firstName,
      lastName: saved.lastName,
      email: saved.email,
      dob: saved.dob,
      group: saved.group,
      instructor: saved.instructor
    });
  } catch (err) {
    res.status(500).json({ message: "Server error while creating user" });
  }
};

// ---- Helper: Get Weakest Area ----
async function getWeakestArea(userId) {
  try {
    // 1. Get last 5 exam records
    const lastExams = await ExamRecord.find({ user: userId })
      .sort({ cts: -1 })
      .limit(5)
      .lean();

    if (!lastExams.length) return "-";
    console.log(`User ${userId}: no exams`);

    const examIds = lastExams.map(e => e._id);

    // 2. Find wrong answers from those exams
    const wrongAnswers = await QuestionRecord.find({
      examRecord: { $in: examIds },
      correct: false
    })
      .populate("question", "tags")
      .lean();

    if (!wrongAnswers.length) return "-";
    console.log(`User ${userId}: no wrong answers`);

    // 3. Count wrong tags
    const counts = {};
    wrongAnswers.forEach(r => {
      (r.question?.tags || []).forEach(tag => {
        counts[tag] = (counts[tag] || 0) + 1;
      });
    });

    if (!Object.keys(counts).length) return "-";
    console.log(`User ${userId}: weakest area counts`, counts);

    // 4. Pick subject with highest wrong count
    return Object.keys(counts).reduce((a, b) =>
      counts[a] >= counts[b] ? a : b
    );
  } catch (err) {
    console.error("Error calculating weakest area:", err);
    return "-";
    
  }
}

// ---- List Students ----
exports.listStudents = async (req, res, next) => {
  try {
    // ----------------------------
    // 1. Overall Theory Pipeline
    // ----------------------------
    const overallTheory = await User.aggregate([
      { $match: {} },
      {
        $lookup: {
          from: "enrollment",
          localField: "_id",
          foreignField: "user.$id",
          as: "enrollments"
        }
      },
      { $unwind: { path: "$enrollments", preserveNullAndEmptyArrays: true } },
      {
        $addFields: {
          completedLessonsCount: { $size: { $ifNull: ["$enrollments.completedLessons", []] } }
        }
      },
      {
        $lookup: {
          from: "course",
          localField: "enrollments.course.$id",
          foreignField: "_id",
          as: "courseDetails"
        }
      },
      { $unwind: { path: "$courseDetails", preserveNullAndEmptyArrays: true } },
      {
        $lookup: {
          from: "module",
          localField: "courseDetails.modules.$id",
          foreignField: "_id",
          as: "moduleDetails"
        }
      },
      {
        $addFields: {
          totalLessons: {
            $sum: {
              $map: {
                input: "$moduleDetails",
                as: "mod",
                in: { $size: { $ifNull: ["$$mod.lessons", []] } }
              }
            }
          }
        }
      },
      {
        $group: {
          _id: "$_id",
          firstName: { $first: "$firstName" },
          lastName: { $first: "$lastName" },
          group: { $first: "$group" },
          totalLessons: { $sum: "$totalLessons" },
          completedLessonsCount: { $sum: "$completedLessonsCount" }
        }
      },
      {
        $addFields: {
          overallTheoryCompleted: {
            $cond: [
              { $gt: ["$totalLessons", 0] },
              {
                $concat: [
                  {
                    $toString: {
                      $round: [
                        { $multiply: [{ $divide: ["$completedLessonsCount", "$totalLessons"] }, 100] },
                        0
                      ]
                    }
                  },
                  "%"
                ]
              },
              "0%"
            ]
          }
        }
      },
      {
        $project: {
          _id: 0,
          userId: "$_id",
          firstName: 1,
          lastName: 1,
          group: 1,
          overallTheoryCompleted: 1
        }
      }
    ]);

    // ----------------------------
    // 2. Exam Records Pipeline
    // ----------------------------
    const examResults = await User.aggregate([
      {
        $lookup: {
          from: "examRecord",
          let: { userId: "$_id" },
          pipeline: [
            { $match: { $expr: { $eq: ["$user.$id", "$$userId"] } } },
            { $sort: { cts: -1 } },
            { $limit: 5 },
            {
              $lookup: {
                from: "exam",
                localField: "exam.$id",
                foreignField: "_id",
                as: "examDetails"
              }
            },
            { $unwind: { path: "$examDetails", preserveNullAndEmptyArrays: true } },
            {
              $addFields: {
                examPercentage: {
                  $cond: [
                    { $gt: [{ $size: { $ifNull: ["$examDetails.questions", []] } }, 0] },
                    {
                      $multiply: [
                        { $divide: ["$correctAnswers", { $size: { $ifNull: ["$examDetails.questions", []] } }] },
                        100
                      ]
                    },
                    null
                  ]
                }
              }
            }
          ],
          as: "recentExams"
        }
      },
      {
        $addFields: {
          mostRecentExamResults: {
            $cond: [
              { $gt: [{ $size: "$recentExams" }, 0] },
              {
                $concat: [
                  { $toString: { $round: [{ $arrayElemAt: ["$recentExams.examPercentage", 0] }, 1] } },
                  "%"
                ]
              },
              "-"
            ]
          },
          examReadiness: {
            $let: {
              vars: {
                percentages: { $map: { input: "$recentExams", as: "e", in: "$$e.examPercentage" } }
              },
              in: {
                $switch: {
                  branches: [
                    { case: { $eq: ["$$percentages", []] }, then: "Low" },
                    { case: { $gte: [{ $avg: "$$percentages" }, 80] }, then: "High" },
                    { case: { $gte: [{ $avg: "$$percentages" }, 70] }, then: "Moderate" }
                  ],
                  default: "Low"
                }
              }
            }
          }
        }
      },
      { $project: { _id: 0, userId: "$_id", mostRecentExamResults: 1, examReadiness: 1 } }
    ]);

    // ----------------------------
    // 3. Merge results (add Weakest Area)
    // ----------------------------
    const examMap = new Map(examResults.map((e) => [e.userId.toString(), e]));

    const students = await Promise.all(
      overallTheory.map(async (s) => {
        const exam = examMap.get(s.userId.toString()) || {};
        const weakestArea = await getWeakestArea(s.userId);

        return {
          ...s,
          mostRecentExamResults: exam.mostRecentExamResults || "-",
          examReadiness: exam.examReadiness || "Low",
          weakestArea
        };
      })
    );

    res.json({ total: students.length, students });
  } catch (err) {
    next(err);
  }
};
