const {
  createInstructor,
  getInstructors,
} = require("../controllers/instructorController");

const Instructor = require("../models/instructorModel");

jest.mock("../models/instructorModel");

const mockReq = (body = {}) => ({
  body,
});
// Mock response object
const mockRes = () => {
  const res = {};
  res.status = jest.fn().mockReturnThis();
  res.json = jest.fn().mockReturnThis();
  return res;
};

// Define mock data
const MOCK_INSTRUCTOR_DATA = {
  firstName: "Jane",
  lastName: "Doe",
  email: "jane.doe@example.com",
};
// Mock saved instructor with _id
const MOCK_SAVED_INSTRUCTOR = {
  ...MOCK_INSTRUCTOR_DATA,
  _id: "60c7283b5f90d10015b633d9",
};
// Tests for instructorController
describe("Instructor Controller Tests", () => {
  let req;
  let res;

  beforeEach(() => {
    jest.clearAllMocks();
    res = mockRes();
  });
// Tests for createInstructor
  describe("createInstructor", () => {
    it("should create a new instructor and return 201 status with the saved object", async () => {
      Instructor.mockImplementation(() => ({
        ...MOCK_INSTRUCTOR_DATA,
        save: jest.fn().mockResolvedValue(MOCK_SAVED_INSTRUCTOR),
      }));

      req = mockReq(MOCK_INSTRUCTOR_DATA);

      await createInstructor(req, res);

      expect(Instructor).toHaveBeenCalledWith(MOCK_INSTRUCTOR_DATA);

      const instructorInstance = Instructor.mock.results[0].value;
      expect(instructorInstance.save).toHaveBeenCalledTimes(1);

      expect(res.status).toHaveBeenCalledWith(201);
      expect(res.json).toHaveBeenCalledWith(MOCK_SAVED_INSTRUCTOR);
    });
// Test: Handles server error during creation
    it("should handle server errors during creation and return 500 status", async () => {
      const mockError = new Error("DB write error");

      Instructor.mockImplementation(() => ({
        ...MOCK_INSTRUCTOR_DATA,
        save: jest.fn().mockRejectedValue(mockError),
      }));

      req = mockReq(MOCK_INSTRUCTOR_DATA);

      await createInstructor(req, res);

      expect(res.status).toHaveBeenCalledWith(500);
      expect(res.json).toHaveBeenCalledWith({
        message: "Failed to create instructor",
      });
    });
  });
// Tests for getInstructors
  describe("getInstructors", () => {
    it("should fetch all instructors and return them as JSON", async () => {
      const mockInstructorsList = [
        { _id: "id1", firstName: "Alice", lastName: "Smith" },
        { _id: "id2", firstName: "Bob", lastName: "Jones" },
      ];

      Instructor.find.mockReturnValue({
        select: jest.fn().mockReturnThis(),
        lean: jest.fn().mockResolvedValue(mockInstructorsList),
      });

      req = mockReq();

      await getInstructors(req, res);

      expect(Instructor.find).toHaveBeenCalledTimes(1);

      const selectCall = Instructor.find().select.mock.calls[0][0];
      expect(selectCall).toBe("_id firstName lastName");

      expect(res.json).toHaveBeenCalledWith(mockInstructorsList);
      expect(res.status).not.toHaveBeenCalled();
    });
// Test: Handles server error during fetching
    it("should handle server errors during fetching and return 500 status", async () => {
      const mockError = new Error("DB read error");

      Instructor.find.mockReturnValue({
        select: jest.fn().mockReturnThis(),
        lean: jest.fn().mockRejectedValue(mockError),
      });

      req = mockReq();

      await getInstructors(req, res);

      expect(res.status).toHaveBeenCalledWith(500);
      expect(res.json).toHaveBeenCalledWith({
        message: "Failed to fetch instructors",
      });
    });
  });
});
