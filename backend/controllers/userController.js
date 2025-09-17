const User = require("../models/userModel");
const ExamRecord = require("../models/examRecordModel");
const Exam = require("../models/examModel");
const QuestionRecord = require("../models/questionRecordModel");
const Question = require("../models/questionModel");
const { validationResult } = require("express-validator");
const mongoose = require("mongoose"); 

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
      groups: groupId ? [groupId] : [],
      instructor: instructorId
    });

    const saved = await user.save();

    // Populate groups to return names
    const savedUser = await User.findById(saved._id)
      .populate("groups", "name") // only populate 'name' field of groups
      .lean();

    res.status(201).json({
      id: savedUser._id,
      firstName: savedUser.firstName,
      lastName: savedUser.lastName,
      email: savedUser.email,
      dob: savedUser.dob,
      groups: savedUser.groups.map(g => g.name), // array of group names
      instructor: savedUser.instructor
    });

  } catch (err) {
    console.error("Error creating user:", err);
    res.status(500).json({ message: "Server error while creating user" });
  }
};

// ---- Helper: Get Weakest Area ----
async function getWeakestArea(userId) {
  try {
    const results = await ExamRecord.aggregate([
      {
        $match: { "user.$id": new mongoose.Types.ObjectId(userId) }
      },
      { $sort: { cts: -1 } },
      { $limit: 5 },
      {
        $lookup: {
          from: "questionRecord",
          let: { examId: "$_id" },
          pipeline: [
            {
              $match: {
                $expr: { $eq: ["$examRecord.$id", "$$examId"] },
                correct: false
              }
            },
            {
              $lookup: {
                from: "question",
                localField: "question.$id",
                foreignField: "_id",
                as: "q"
              }
            },
            { $unwind: "$q" },
            { $unwind: "$q.tags" },
            {
              $match: {
                "q.tags": { $in: ["PERF", "AERO", "HUF", "LAW", "BAK", "NAV", "MET"] }
              }
            },
            {
              $group: {
                _id: "$q.tags",
                wrongCount: { $sum: 1 }
              }
            }
          ],
          as: "wrongByTag"
        }
      },
      { $unwind: "$wrongByTag" },
      {
        $group: {
          _id: "$wrongByTag._id",
          totalWrong: { $sum: "$wrongByTag.wrongCount" }
        }
      },
      { $sort: { totalWrong: -1 } },
      { $limit: 1 } // only weakest subject
    ]);

    if (results.length > 0) {
      return results[0]._id; // e.g. "AERO"
    } else {
      return "-";
    }
  } catch (err) {
    console.error("Error in getWeakestArea:", err);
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
          // ---- groups: { $first: "$groups" }, // <-- keep array of group ObjectIds
          totalLessons: { $sum: "$totalLessons" },
          completedLessonsCount: { $sum: "$completedLessonsCount" },
          allGroups: { $first: "$groups" } // keep full array for lookup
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
      // ---- Fetch all groups as array ----
      {
        $lookup: {
          from: "groups",
          localField: "allGroups",
          foreignField: "_id",
          as: "groupDetails"
        }
      },
      {
        $addFields: {
          mostRecentGroup: {
            $let: {
              vars: { lastGroupId: { $arrayElemAt: ["$allGroups", -1] } },
              in: {
                $first: {
                  $filter: {
                    input: "$groupDetails",
                    as: "g",
                    cond: { $eq: ["$$g._id", "$$lastGroupId"] }
                  }
                }
              }
            }
          }
        }
      },
      {
        $addFields: {
          groups: { $ifNull: ["$mostRecentGroup.name", "-"] }
        }
      },
      {
        $project: {
          _id: 0,
          userId: "$_id",
          firstName: 1,
          lastName: 1,
          groups: 1,
          overallTheoryCompleted: 1
        }
      }
    ]);

    // ----------------------------
    // 2. Exam Records Pipeline (unchanged)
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
                    { case: { $eq: ["$$percentages", []] }, then: "-" },
                    { case: { $gte: [{ $avg: "$$percentages" }, 80] }, then: "High" },
                    { case: { $gte: [{ $avg: "$$percentages" }, 70] }, then: "Moderate" },
                    { case: { $lt: [{ $avg: "$$percentages" }, 70] }, then: "Low" }
                  ],
                  default: "-"
                }
              }
            }
          }
        }
      },
      { $project: { _id: 0, userId: "$_id", mostRecentExamResults: 1, examReadiness: 1 } }
    ]);

    // ----------------------------
    // 3. Most Recent Enrollment Pipeline (unchanged)
    // ----------------------------
    const recentEnrollment = await User.aggregate([
      {
        $lookup: {
          from: "enrollment",
          let: { userId: "$_id" },
          pipeline: [
            { $match: { $expr: { $eq: ["$user.$id", "$$userId"] } } },
            { $sort: { createdDate: -1 } },
            { $limit: 1 },
            {
              $lookup: {
                from: "course",
                localField: "course.$id",
                foreignField: "_id",
                as: "courseDetails"
              }
            },
            { $unwind: { path: "$courseDetails", preserveNullAndEmptyArrays: true } },
            {
              $project: { shortTitle: { $ifNull: ["$courseDetails.shortTitle", "-"] } }
            }
          ],
          as: "mostRecentEnrollment"
        }
      },
      {
        $addFields: {
          mostRecentEnrollment: {
            $cond: [
              { $gt: [{ $size: "$mostRecentEnrollment" }, 0] },
              { $arrayElemAt: ["$mostRecentEnrollment.shortTitle", 0] },
              "-"
            ]
          }
        }
      },
      { $project: { _id: 0, userId: "$_id", mostRecentEnrollment: 1 } }
    ]);

    // ----------------------------
    // 4. Merge results (add Weakest Area + Enrollment)
    // ----------------------------
    const examMap = new Map(examResults.map((e) => [e.userId.toString(), e]));
    const enrollMap = new Map(recentEnrollment.map((e) => [e.userId.toString(), e]));

    const students = await Promise.all(
      overallTheory.map(async (s) => {
        const exam = examMap.get(s.userId.toString()) || {};
        const enroll = enrollMap.get(s.userId.toString()) || {};
        const weakestArea = await getWeakestArea(s.userId);

        return {
          ...s,
          mostRecentEnrollment: enroll.mostRecentEnrollment || "-",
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
