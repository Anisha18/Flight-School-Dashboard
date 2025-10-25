const User = require("../models/userModel");
const ExamRecord = require("../models/examRecordModel");
const Exam = require("../models/examModel");
const QuestionRecord = require("../models/questionRecordModel");
const Question = require("../models/questionModel");
const { validationResult } = require("express-validator");
const Enrollment = require("../models/enrolmentModel");
const mongoose = require("mongoose");
const Module = require("../models/moduleModel");
const Group = require("../models/groupModel"); // Assuming you have a Group model

// ---- Create User ----
exports.createUser = async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty())
    return res
      .status(400)
      .json({ message: "Invalid input", errors: errors.array() });

  const { firstName, lastName, email, dob, groupId, instructorId } = req.body;

  try {
    const exists = await User.findOne({ email }).lean();
    if (exists)
      return res.status(409).json({ message: "Email already exists" });

    const user = new User({
      firstName,
      lastName,
      email: (email || "").trim().toLowerCase(),
      dob,
      groups: groupId ? [groupId] : [],
      instructor: instructorId,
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
      groups: savedUser.groups.map((g) => g.name), // array of group names
      instructor: savedUser.instructor,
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
        $match: { "user.$id": new mongoose.Types.ObjectId(userId) },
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
                correct: false,
              },
            },
            {
              $lookup: {
                from: "question",
                localField: "question.$id",
                foreignField: "_id",
                as: "q",
              },
            },
            { $unwind: "$q" },
            { $unwind: "$q.tags" },
            {
              $match: {
                "q.tags": {
                  $in: ["PERF", "AERO", "HUF", "LAW", "BAK", "NAV", "MET"],
                },
              },
            },
            {
              $group: {
                _id: "$q.tags",
                wrongCount: { $sum: 1 },
              },
            },
          ],
          as: "wrongByTag",
        },
      },
      { $unwind: "$wrongByTag" },
      {
        $group: {
          _id: "$wrongByTag._id",
          totalWrong: { $sum: "$wrongByTag.wrongCount" },
        },
      },
      { $sort: { totalWrong: -1 } },
      { $limit: 1 },
    ]);

    if (results.length > 0) {
      return results[0]._id;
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
      { $match: { enabled: true } },
      {
        $lookup: {
          from: "enrollment",
          localField: "_id",
          foreignField: "user.$id",
          as: "enrollments",
        },
      },
      { $unwind: { path: "$enrollments", preserveNullAndEmptyArrays: true } },
      {
        $addFields: {
          completedLessonsCount: {
            $size: { $ifNull: ["$enrollments.completedLessons", []] },
          },
        },
      },
      {
        $lookup: {
          from: "course",
          localField: "enrollments.course.$id",
          foreignField: "_id",
          as: "courseDetails",
        },
      },
      { $unwind: { path: "$courseDetails", preserveNullAndEmptyArrays: true } },
      {
        $lookup: {
          from: "module",
          localField: "courseDetails.modules.$id",
          foreignField: "_id",
          as: "moduleDetails",
        },
      },
      {
        $addFields: {
          totalLessons: {
            $sum: {
              $map: {
                input: "$moduleDetails",
                as: "mod",
                in: { $size: { $ifNull: ["$$mod.lessons", []] } },
              },
            },
          },
        },
      },
      {
        $group: {
          _id: "$_id",
          firstName: { $first: "$firstName" },
          lastName: { $first: "$lastName" },
          email: { $first: "$email" },
          // ---- groups: { $first: "$groups" }, // <-- keep array of group ObjectIds
          totalLessons: { $sum: "$totalLessons" },
          completedLessonsCount: { $sum: "$completedLessonsCount" },
          allGroups: { $first: "$groups" }, // keep full array for lookup
        },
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
                        {
                          $multiply: [
                            {
                              $divide: [
                                "$completedLessonsCount",
                                "$totalLessons",
                              ],
                            },
                            100,
                          ],
                        },
                        0,
                      ],
                    },
                  },
                  "%",
                ],
              },
              "0%",
            ],
          },
        },
      },
      // ---- Fetch all groups as array ----
      {
        $lookup: {
          from: "groups",
          localField: "allGroups",
          foreignField: "_id",
          as: "groupDetails",
        },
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
                    cond: { $eq: ["$$g._id", "$$lastGroupId"] },
                  },
                },
              },
            },
          },
        },
      },
      {
        $addFields: {
          groups: { $ifNull: ["$mostRecentGroup.name", "-"] },
        },
      },
      {
        $project: {
          _id: 0,
          userId: "$_id",
          firstName: 1,
          lastName: 1,
          email: 1,
          groups: 1,
          overallTheoryCompleted: 1,
        },
      },
    ]);

    // ----------------------------
    // 2. Exam Records Pipeline (unchanged)
    // ----------------------------
    const examResults = await User.aggregate([
      { $match: { enabled: true } }, // <-- Added at the top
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
                as: "examDetails",
              },
            },
            {
              $unwind: {
                path: "$examDetails",
                preserveNullAndEmptyArrays: true,
              },
            },
            {
              $addFields: {
                examPercentage: {
                  $cond: [
                    {
                      $gt: [
                        { $size: { $ifNull: ["$examDetails.questions", []] } },
                        0,
                      ],
                    },
                    {
                      $multiply: [
                        {
                          $divide: [
                            "$correctAnswers",
                            {
                              $size: {
                                $ifNull: ["$examDetails.questions", []],
                              },
                            },
                          ],
                        },
                        100,
                      ],
                    },
                    null,
                  ],
                },
              },
            },
          ],
          as: "recentExams",
        },
      },
      {
        $addFields: {
          mostRecentExamResults: {
            $cond: [
              { $gt: [{ $size: "$recentExams" }, 0] },
              {
                $concat: [
                  {
                    $toString: {
                      $round: [
                        { $arrayElemAt: ["$recentExams.examPercentage", 0] },
                        1,
                      ],
                    },
                  },
                  "%",
                ],
              },
              "-",
            ],
          },
          examReadiness: {
            $let: {
              vars: {
                percentages: {
                  $map: {
                    input: "$recentExams",
                    as: "e",
                    in: "$$e.examPercentage",
                  },
                },
              },
              in: {
                $switch: {
                  branches: [
                    { case: { $eq: ["$$percentages", []] }, then: "-" },
                    {
                      case: { $gte: [{ $avg: "$$percentages" }, 80] },
                      then: "High",
                    },
                    {
                      case: { $gte: [{ $avg: "$$percentages" }, 70] },
                      then: "Moderate",
                    },
                    {
                      case: { $lt: [{ $avg: "$$percentages" }, 70] },
                      then: "Low",
                    },
                  ],
                  default: "-",
                },
              },
            },
          },
        },
      },
      {
        $project: {
          _id: 0,
          userId: "$_id",
          mostRecentExamResults: 1,
          examReadiness: 1,
        },
      },
    ]);

    // ----------------------------
    // 3. Most Recent Enrollment Pipeline (unchanged)
    // ----------------------------
    const recentEnrollment = await User.aggregate([
      { $match: { enabled: true } }, // <-- Added at the top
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
                as: "courseDetails",
              },
            },
            {
              $unwind: {
                path: "$courseDetails",
                preserveNullAndEmptyArrays: true,
              },
            },
            {
              $project: {
                shortTitle: { $ifNull: ["$courseDetails.shortTitle", "-"] },
                createdDate: 1,
              },
            },
          ],
          as: "mostRecentEnrollment",
        },
      },
      {
        $addFields: {
          mostRecentEnrollment: {
            $cond: [
              { $gt: [{ $size: "$mostRecentEnrollment" }, 0] },
              { $arrayElemAt: ["$mostRecentEnrollment.shortTitle", 0] },
              "-",
            ],
          },
        },
      },
      {
        $project: {
          _id: 0,
          userId: "$_id",
          mostRecentEnrollment: 1,
          mostRecentEnrollmentDate: 1,
        },
      },
    ]);

    // ----------------------------
    // 4. Merge results (add Weakest Area + Enrollment)
    // ----------------------------
    const examMap = new Map(examResults.map((e) => [e.userId.toString(), e]));
    const enrollMap = new Map(
      recentEnrollment.map((e) => [e.userId.toString(), e])
    );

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
          weakestArea,
        };
      })
    );

    res.json({ total: students.length, students });
  } catch (err) {
    next(err);
  }
};

// ---- Get Student by ID ----
exports.getStudentById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const objectId = new mongoose.Types.ObjectId(id);

    // --- Basic info with groups ---
    const user = await User.aggregate([
      { $match: { _id: objectId, enabled: true } },
      {
        $lookup: {
          from: "groups",
          localField: "groups",
          foreignField: "_id",
          as: "groupDetails",
        },
      },
      {
        $project: {
          _id: 1,
          firstName: 1,
          lastName: 1,
          email: 1,
          enabled: 1,
          groups: {
            $cond: [
              { $gt: [{ $size: "$groupDetails" }, 0] },
              {
                $reduce: {
                  input: "$groupDetails.name",
                  initialValue: "",
                  in: {
                    $cond: [
                      { $eq: ["$$value", ""] },
                      "$$this",
                      { $concat: ["$$value", ", ", "$$this"] },
                    ],
                  },
                },
              },
              "-",
            ],
          },
        },
      },
    ]);

    const student = user[0];
    if (!student) return res.status(404).json({ message: "Student not found" });

    // --- Subject mapping ---
    const subject_mapping = {
      Aerodynamics: "AERO",
      "Duc's Version of Aerodynamics": "AERO",
      "Human Factors": "HUF",
      "Dupe of Human Factors": "HUF",
      Performance: "PERF",
      Navigation: "NAV",
      Meteorology: "MET",
      Law: "LAW",
      "Basic Aeronautical Knowledge": "BAK",
      "Aircraft General Knowledge": "AGK",
      "Radio Telephony": "COM",
      "Flight Planning": "FPL",
    };

    // --- Enrollments ---
    const enrollments = await Enrollment.aggregate([
      { $match: { "user.$id": objectId } },
      {
        $lookup: {
          from: "course",
          localField: "course.$id",
          foreignField: "_id",
          as: "courseDetails",
        },
      },
      { $unwind: { path: "$courseDetails", preserveNullAndEmptyArrays: true } },
      {
        $lookup: {
          from: "module",
          localField: "courseDetails.modules.$id",
          foreignField: "_id",
          as: "modules",
        },
      },
      {
        $project: {
          enrollmentId: "$_id",
          course: { $ifNull: ["$courseDetails.shortTitle", "-"] },
          createdDate: 1,
          completedLessons: 1,
          modules: {
            $map: {
              input: "$modules",
              as: "mod",
              in: {
                title: "$$mod.title",
                code: "$$mod.code",
                lessonIds: "$$mod.lessons.$id",
                totalLessons: { $size: { $ifNull: ["$$mod.lessons", []] } },
              },
            },
          },
        },
      },
    ]);

    // --- Exams with course linkage ---
    const exams = await ExamRecord.aggregate([
      { $match: { "user.$id": objectId } },
      {
        $lookup: {
          from: "exam",
          localField: "exam.$id",
          foreignField: "_id",
          as: "examDetails",
        },
      },
      { $unwind: "$examDetails" },
      {
        $lookup: {
          from: "course",
          localField: "examDetails.course.$id",
          foreignField: "_id",
          as: "courseDetails",
        },
      },
      { $unwind: { path: "$courseDetails", preserveNullAndEmptyArrays: true } },
      {
        $project: {
          correctAnswers: 1,
          totalQuestions: {
            $size: { $ifNull: ["$examDetails.questions", []] },
          },
          course: {
            $cond: [
              { $gt: [{ $size: { $ifNull: ["$courseDetails", []] } }, 0] },
              "$courseDetails.shortTitle",
              { $arrayElemAt: ["$examDetails.tags", 0] },
            ],
          },
        },
      },
    ]);

    // --- Build response ---
    const theoryProgress = [];
    const subjectBreakdowns = [];
    const allSubjectsInvolvedSet = new Set();

    for (const enr of enrollments) {
      const completedLessons = (enr.completedLessons || []).map((c) =>
        c.toString()
      );

      const courseSubjects = [
        ...new Set(
          enr.modules.map((m) => subject_mapping[m.title] || m.code || m.title)
        ),
      ];

      courseSubjects.forEach((s) => allSubjectsInvolvedSet.add(s));

      const subjectTotals = {};
      enr.modules.forEach((mod) => {
        const code = subject_mapping[mod.title] || mod.code || mod.title;
        if (!subjectTotals[code]) {
          subjectTotals[code] = { total: 0, completed: 0 };
        }
        subjectTotals[code].total += mod.totalLessons || 0;
        subjectTotals[code].completed += completedLessons.filter((cl) =>
          mod.lessonIds.map((x) => x.toString()).includes(cl)
        ).length;
      });

      const modules = courseSubjects.map((code) => {
        const data = subjectTotals[code] || { total: 0, completed: 0 };
        return {
          subject: code,
          percentage:
            data.total > 0
              ? Math.round((data.completed / data.total) * 100)
              : 0,
        };
      });

      const totalLessons = Object.values(subjectTotals).reduce(
        (sum, s) => sum + s.total,
        0
      );
      const totalCompleted = Object.values(subjectTotals).reduce(
        (sum, s) => sum + s.completed,
        0
      );
      const overall =
        totalLessons > 0
          ? `${Math.round((totalCompleted / totalLessons) * 100)}%`
          : "0%";

      theoryProgress.push({
        enrollmentId: enr.enrollmentId,
        course: enr.course,
        createdDate: enr.createdDate,
        modules,
        overall,
        subjects: courseSubjects,
      });

      let breakdown = [];
      if (courseSubjects.length > 0) {
        const subjectAgg = await QuestionRecord.aggregate([
          { $match: { "examRecord.$id": { $in: exams.map((e) => e._id) } } },
          {
            $lookup: {
              from: "question",
              localField: "question.$id",
              foreignField: "_id",
              as: "q",
            },
          },
          { $unwind: "$q" },
          { $unwind: "$q.tags" },
          { $match: { "q.tags": { $in: courseSubjects } } },
          {
            $group: {
              _id: "$q.tags",
              total: { $sum: 1 },
              correct: { $sum: { $cond: ["$correct", 1, 0] } },
            },
          },
          {
            $project: {
              subject: "$_id",
              percentage: {
                $cond: [
                  { $gt: ["$total", 0] },
                  {
                    $round: [
                      { $multiply: [{ $divide: ["$correct", "$total"] }, 100] },
                      0,
                    ],
                  },
                  0,
                ],
              },
            },
          },
        ]);

        breakdown = courseSubjects.map((code) => {
          const found = subjectAgg.find((s) => s.subject === code);
          return { subject: code, percentage: found ? found.percentage : 0 };
        });
      }

      subjectBreakdowns.push({
        enrollmentId: enr.enrollmentId,
        course: enr.course,
        breakdown,
      });
    }

    const courseExamResults = {};
    for (const e of exams) {
      const course = e.course || "-";
      const percentage = e.totalQuestions
        ? Math.round((e.correctAnswers / e.totalQuestions) * 100)
        : 0;

      if (!courseExamResults[course]) {
        courseExamResults[course] = {
          examHistoryTrend: [],
          mostRecentExamResult: null,
        };
      }
      courseExamResults[course].examHistoryTrend.push(percentage);
      courseExamResults[course].mostRecentExamResult = percentage;
    }

    for (const course in courseExamResults) {
      courseExamResults[course].examHistoryTrend.reverse();
    }

    res.json({
      id: student._id,
      firstName: student.firstName,
      lastName: student.lastName,
      email: student.email,
      enabled: student.enabled,
      groups: student.groups,
      theoryProgress,
      enrolledDate:
        theoryProgress.length > 0 ? theoryProgress[0].createdDate : null,
      subjectBreakdowns,
      subjectsInvolved: [...allSubjectsInvolvedSet],
      courseExamResults,
    });
  } catch (err) {
    console.error("Error in getStudentById:", err);
    res.status(500).json({
      message: "Internal server error",
      error: err.message,
    });
  }
};

exports.updateStudentStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { enabled } = req.body;

    if (typeof enabled !== "boolean") {
      return res.status(400).json({ message: "enabled must be true or false" });
    }

    const updated = await User.findByIdAndUpdate(
      id,
      { enabled },
      { new: true }
    ).lean();
    if (!updated) return res.status(404).json({ message: "Student not found" });

    res.json({
      message: `Student status updated to ${
        updated.enabled ? "Active" : "Inactive"
      }`,
      student: {
        id: updated._id,
        firstName: updated.firstName,
        lastName: updated.lastName,
        enabled: updated.enabled, // Send the boolean to the frontend
      },
    });
  } catch (err) {
    console.error("Error updating student status:", err);
    res.status(500).json({ message: "Server error while updating status" });
  }
};
