const {
  createUser,
  listStudents,
  getStudentById,
  updateStudentStatus,
} = require("../controllers/userController");
// Import models
const User = require("../models/userModel");
const ExamRecord = require("../models/examRecordModel");
const QuestionRecord = require("../models/questionRecordModel");
const Enrollment = require("../models/enrolmentModel");
// Import validationResult
const { validationResult } = require("express-validator");
// Mock models and validationResult
jest.mock("../models/userModel");
jest.mock("../models/examRecordModel");
jest.mock("../models/questionRecordModel");
jest.mock("../models/enrolmentModel");
jest.mock("express-validator");
// Helper functions to mock req and res
const mockReq = (body = {}, params = {}, query = {}, headers = {}) => ({
  body,
  params,
  query,
  headers,
});
// Mock response object
const mockRes = () => {
  const res = {};
  res.status = jest.fn().mockReturnThis();
  res.json = jest.fn().mockReturnThis();
  return res;
};
// Tests for userController
describe("User Controller", () => {
  let req;
  let res;
// Reset mocks before each test
  beforeEach(() => {
    jest.clearAllMocks();
    res = mockRes();
  });
// Tests for createUser
  describe("createUser", () => {
    it("should return 201 and created user on success", async () => {
      validationResult.mockReturnValue({ isEmpty: () => true });

      User.findOne.mockReturnValue({ lean: jest.fn().mockResolvedValue(null) });

      const savedId = "saved-id";
      User.mockImplementation(() => ({
        save: jest.fn().mockResolvedValue({ _id: savedId }),
      }));

      const savedUser = {
        _id: savedId,
        firstName: "John",
        lastName: "Doe",
        email: "john@example.com",
        dob: "1990-01-01",
        groups: [{ name: "G1" }],
        instructor: "inst1",
      };

      User.findById.mockReturnValue({
        populate: jest.fn().mockReturnThis(),
        lean: jest.fn().mockResolvedValue(savedUser),
      });
// Prepare request
      req = mockReq({
        firstName: "John",
        lastName: "Doe",
        email: "john@example.com",
      });

      await createUser(req, res);

      expect(User.findOne).toHaveBeenCalledWith({ email: "john@example.com" });
      expect(res.status).toHaveBeenCalledWith(201);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ id: savedId, email: "john@example.com" })
      );
    });
// Validation failure test
    it("should return 400 when validation fails", async () => {
      validationResult.mockReturnValue({
        isEmpty: () => false,
        array: () => [{ msg: "bad" }],
      });
      req = mockReq({});
      await createUser(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({
        message: "Invalid input",
        errors: [{ msg: "bad" }],
      });
    });

    it("should return 409 when email already exists", async () => {
      validationResult.mockReturnValue({ isEmpty: () => true });
      User.findOne.mockReturnValue({
        lean: jest.fn().mockResolvedValue({ email: "exists@example.com" }),
      });
      req = mockReq({ email: "exists@example.com" });
      await createUser(req, res);
      expect(res.status).toHaveBeenCalledWith(409);
      expect(res.json).toHaveBeenCalledWith({
        message: "Email already exists",
      });
    });
// Unexpected error test
    it("should return 500 on unexpected error", async () => {
      validationResult.mockReturnValue({ isEmpty: () => true });
      User.findOne.mockReturnValue({
        lean: jest.fn().mockRejectedValue(new Error("DB fail")),
      });
      req = mockReq({ email: "err@example.com" });
      await createUser(req, res);
      expect(res.status).toHaveBeenCalledWith(500);
      expect(res.json).toHaveBeenCalledWith({
        message: "Server error while creating user",
      });
    });
  });
// Tests for listStudents
  describe("listStudents", () => {
    it("should return combined student list", async () => {
      const overall = [
        {
          userId: "u1",
          firstName: "A",
          lastName: "B",
          email: "a@b.com",
          groups: "G1",
          overallTheoryCompleted: "50%",
        },
      ];
//query mocks
      const exams = [
        { userId: "u1", mostRecentExamResults: "80%", examReadiness: "High" },
      ];

      const enroll = [{ userId: "u1", mostRecentEnrollment: "Course 1" }];

      User.aggregate
        .mockResolvedValueOnce(overall)
        .mockResolvedValueOnce(exams)
        .mockResolvedValueOnce(enroll);

      ExamRecord.aggregate.mockResolvedValue([]);

      req = mockReq();
      const next = jest.fn();
      await listStudents(req, res, next);

      expect(res.json).toHaveBeenCalledWith({
        total: 1,
        students: expect.any(Array),
      });
      const callArg = res.json.mock.calls[0][0];
      expect(callArg.students[0]).toEqual(
        expect.objectContaining({
          userId: "u1",
          mostRecentExamResults: "80%",
          mostRecentEnrollment: "Course 1",
          weakestArea: "-",
        })
      );
    });
// should return empty list when no students found
    it("should call next on aggregate failure", async () => {
      User.aggregate.mockRejectedValue(new Error("agg fail"));
      const next = jest.fn();
      await listStudents(mockReq(), res, next);
      expect(next).toHaveBeenCalled();
    });
// Test weakestArea inclusion
    it("should include weakestArea when ExamRecord.aggregate returns a tag", async () => {
      const uid = "507f1f77bcf86cd799439016";
      const overall = [
        {
          userId: uid,
          firstName: "X",
          lastName: "Y",
          email: "x@y.com",
          groups: "G1",
          overallTheoryCompleted: "100%",
        },
      ];
      const exams = [];
      const enroll = [];

      User.aggregate
        .mockResolvedValueOnce(overall)
        .mockResolvedValueOnce(exams)
        .mockResolvedValueOnce(enroll);

      ExamRecord.aggregate.mockResolvedValue([{ _id: "AERO" }]);

      req = mockReq();
      const next = jest.fn();
      await listStudents(req, res, next);

      const callArg = res.json.mock.calls[0][0];
      expect(callArg.students[0].weakestArea).toBe("AERO");
    });
// Test weakestArea fallback
    it("should return '-' for weakestArea when no exam records exist", async () => {
      // Overall theory has one student
      User.aggregate
        .mockResolvedValueOnce([{ userId: "507f1f77bcf86cd799439016", firstName: "A", lastName: "B", email: "a@b.com", groups: "G1", overallTheoryCompleted: "50%" }])
        .mockResolvedValueOnce([]) // examResults
        .mockResolvedValueOnce([]); // recentEnrollment

      ExamRecord.aggregate.mockResolvedValue([]); // <- ensures else in getWeakestArea

      const next = jest.fn();
      const res = mockRes();
      await listStudents(mockReq(), res, next);

      const student = res.json.mock.calls[0][0].students[0];
      expect(student.weakestArea).toBe("-");
    });
  });
// Tests for getStudentById
  describe("getStudentById", () => {
    it("should return student details when found", async () => {
      const student = {
        _id: "507f1f77bcf86cd799439011",
        firstName: "F",
        lastName: "L",
        email: "e",
        enabled: true,
        groups: "G1",
      };
      User.aggregate.mockResolvedValue([student]);
      Enrollment.aggregate.mockResolvedValue([]);
      ExamRecord.aggregate.mockResolvedValue([]);
      QuestionRecord.aggregate.mockResolvedValue([]);

      req = mockReq({}, { id: student._id });

      await getStudentById(req, res, jest.fn());

      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ id: student._id, email: student.email })
      );
    });

    it("should return 404 when student not found", async () => {
      User.aggregate.mockResolvedValue([]);
      req = mockReq({}, { id: "507f1f77bcf86cd799439012" });
      await getStudentById(req, res, jest.fn());
      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.json).toHaveBeenCalledWith({ message: "Student not found" });
    });
// should return 500 on internal error
    it("should return 500 on internal error", async () => {
      User.aggregate.mockRejectedValue(new Error("boom"));
      req = mockReq({}, { id: "id1" });
      await getStudentById(req, res, jest.fn());
      expect(res.status).toHaveBeenCalledWith(500);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ message: "Internal server error" })
      );
    });
// Test computation of progress and results
    it("should compute theoryProgress, subjectBreakdowns and courseExamResults when enrollments and exams present", async () => {
      const studentId = "507f1f77bcf86cd799439013";
      const student = {
        _id: studentId,
        firstName: "F",
        lastName: "L",
        email: "e",
        enabled: true,
        groups: "G1",
      };
      User.aggregate.mockResolvedValue([student]);

      const lessonId1 = "507f1f77bcf86cd799439014";
      const lessonId2 = "507f1f77bcf86cd799439015";

      Enrollment.aggregate.mockResolvedValue([
        {
          enrollmentId: "enr1",
          course: "Course X",
          createdDate: "2020-01-01",
          completedLessons: [lessonId1],
          modules: [
            {
              title: "Aerodynamics",
              code: "AERO",
              lessonIds: [lessonId1, lessonId2],
              totalLessons: 2,
            },
          ],
        },
      ]);

      ExamRecord.aggregate.mockResolvedValue([
        {
          _id: "ex1",
          correctAnswers: 1,
          totalQuestions: 2,
          course: "Course X",
        },
      ]);

      QuestionRecord.aggregate.mockResolvedValue([
        { subject: "AERO", percentage: 50 },
      ]);

      req = mockReq({}, { id: studentId });

      await getStudentById(req, res, jest.fn());

      expect(res.json).toHaveBeenCalled();
      const out = res.json.mock.calls[0][0];
      expect(out.theoryProgress).toHaveLength(1);
      expect(out.subjectBreakdowns).toHaveLength(1);
      expect(out.subjectsInvolved).toContain("AERO");
      expect(
        out.courseExamResults["Course X"].mostRecentExamResult
      ).toBeGreaterThanOrEqual(0);
      expect(
        Array.isArray(out.courseExamResults["Course X"].examHistoryTrend)
      ).toBe(true);
    });
  });
// unit tests for updateStudentStatus
  describe("updateStudentStatus", () => {
    it("should update and return student status", async () => {
      const updated = {
        _id: "id1",
        firstName: "F",
        lastName: "L",
        enabled: true,
      };
      User.findByIdAndUpdate = jest
        .fn()
        .mockReturnValue({ lean: jest.fn().mockResolvedValue(updated) });
      req = mockReq({ enabled: true }, { id: "id1" });
      await updateStudentStatus(req, res);
      expect(User.findByIdAndUpdate).toHaveBeenCalledWith(
        "id1",
        { enabled: true },
        { new: true }
      );
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          message: expect.stringContaining("Student status updated"),
        })
      );
    });
// should return 400 if enabled missing/invalid
    it("should return 400 if enabled missing/invalid", async () => {
      req = mockReq({ enabled: "yes" }, { id: "id1" });
      await updateStudentStatus(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({
        message: "enabled must be true or false",
      });
    });

    it("should return 404 if student not found", async () => {
      User.findByIdAndUpdate = jest
        .fn()
        .mockReturnValue({ lean: jest.fn().mockResolvedValue(null) });
      req = mockReq({ enabled: false }, { id: "noid" });
      await updateStudentStatus(req, res);
      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.json).toHaveBeenCalledWith({ message: "Student not found" });
    });
// should return 500 on error
    it("should return 500 on error", async () => {
      User.findByIdAndUpdate = jest.fn().mockReturnValue({
        lean: jest.fn().mockRejectedValue(new Error("fail")),
      });
      req = mockReq({ enabled: false }, { id: "id1" });
      await updateStudentStatus(req, res);
      expect(res.status).toHaveBeenCalledWith(500);
      expect(res.json).toHaveBeenCalledWith({
        message: "Server error while updating status",
      });
    });
  });
});
